import assert from "node:assert/strict"
import { test } from "node:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { execFile, execFileSync } from "node:child_process"
import { promisify } from "node:util"
import { mkTmp } from "../dev-tools/_testutil.test.mjs"
import * as guard from "../dev-tools/_bash_guard.js"
import * as core from "./_pipeline_core.js"

import {
  repoInfo,
  snapshot,
  gitAnomalies,
  scratchDir,
  ensureScratch,
  withLock,
  toRel,
  parsePorcelainZ,
  redact,
  changedFiles,
} from "../dev-tools/_repo.js"
import { writeSession, readSession, listSessions, rootRecordFor, isLive } from "../dev-tools/_sessions.js"
import { checkBash, checkWritePath, tokenize, editTargets } from "../dev-tools/_bash_guard.js"
import { planCommit, executeCommit, conflictingClaims, roleOf, isPipelineAgent } from "./_pipeline_core.js"

function sh(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()
}

function mkRepo() {
  const dir = mkTmp("pipe-core-")
  sh(dir, "init", "-q", "-b", "main")
  sh(dir, "config", "user.email", "t@example.com")
  sh(dir, "config", "user.name", "Test")
  sh(dir, "config", "commit.gpgsign", "false")
  sh(dir, "config", "core.autocrlf", "false")
  fs.writeFileSync(path.join(dir, "a.txt"), "a\n")
  fs.writeFileSync(path.join(dir, "b.txt"), "b\n")
  sh(dir, "add", ".")
  sh(dir, "commit", "-qm", "init")
  return dir
}

const ctxFor = (dir) => {
  const info = repoInfo(dir)
  return { info, cwd: dir, scratch: scratchDir(info) }
}

// ------------------------------------------------------------- basics

test("agent naming helpers", () => {
  assert.equal(isPipelineAgent("pipeline-orchestrator"), true)
  assert.equal(roleOf("pipeline-executor"), "executor")
  assert.equal(roleOf("pipeline-post_session"), "post_session")
  assert.equal(roleOf("hybrid-pipeline-executor"), "executor")
  assert.equal(roleOf("mistral-pipeline-post_session"), "post_session")
  assert.equal(roleOf("build"), null)
  assert.equal(isPipelineAgent("go-pipeline-tester"), true)
  assert.equal(isPipelineAgent("docs-orchestrator"), false)
})

test("parsePorcelainZ handles untracked, deleted and renames", () => {
  const out = ["?? new.txt", " M a.txt", "D  gone.txt", "R  after.txt", "before.txt", ""].join("\0")
  const items = parsePorcelainZ(out)
  assert.deepEqual(items.map((i) => i.path), ["new.txt", "a.txt", "gone.txt", "after.txt"])
  assert.equal(items[0].untracked, true)
  assert.equal(items[2].deleted, true)
  assert.equal(items[3].orig, "before.txt")
})

test("redact masks common secret shapes", () => {
  assert.match(redact("API_KEY=abcd1234efgh"), /\[REDACTED\]/)
  assert.match(redact("Authorization: Bearer abcdef123456789"), /Bearer \[REDACTED\]/)
  assert.equal(redact("nothing to hide"), "nothing to hide")
})

// ------------------------------------------------------------ bash guard

test("tokenize: segments, redirects, nested substitutions", () => {
  const t = tokenize('echo "a b" > out.txt && rm -f x $(cat y) 2>/dev/null')
  assert.deepEqual(t.segments[0], ["echo", "a b"])
  assert.ok(t.redirects.includes("out.txt"))
  assert.ok(t.redirects.includes("/dev/null"))
  assert.deepEqual(t.segments[1].slice(0, 3), ["rm", "-f", "x"])
  assert.deepEqual(t.nested, ["cat y"])
})

test("tokenize: ANSI-C quoted strings do not retain the dollar prefix", () => {
  assert.deepEqual(tokenize("$'git checkout -b evil'").segments, [["git checkout -b evil"]])
  assert.deepEqual(tokenize(String.raw`$'hello\nworld'`).segments, [["hello\nworld"]])
})

test("checkBash: ANSI-C escapes are decoded before recursive shell validation", () => {
  const ctx = ctxFor(mkRepo())
  assert.ok(checkBash(String.raw`bash -c $'git\x20stash'`, "executor", ctx))
  assert.match(checkBash(String.raw`bash -c $'git\qstash'`, "executor", ctx), /ANSI-C/)
})

test("tokenize: heredoc bodies are data, ${VAR} stays one token, >&2 leaves no stray token", () => {
  const t = tokenize("cat <<'EOF'\nrm -rf /tmp/x\nEOF\necho ${HOME}/x >&2")
  const flat = t.segments.map((s) => s.join(" "))
  assert.deepEqual(flat, ["cat", "echo ${HOME}/x"])
})

test("checkBash: unsafe git mutations remain blocked for executor", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  for (const cmd of [
    "git checkout -b x", "git checkout main", "git checkout a.txt", "git switch -c x", "git worktree add ../wt",
    "git stash", "git stash pop", "git reset --hard", "git clean -fd", "git push", "git commit -m x",
    "git add -A", "git add .", "git restore a.txt", "git branch new-b", "git tag v1",
    "git diff --output=/tmp/x",
    "git -C ../elsewhere status", "git --git-dir=/x status", "git -c core.hooksPath=/x status",
    "git status && git checkout x", "git status && rm -rf ~/x", "echo $(git stash)",
  ]) {
    assert.ok(checkBash(cmd, "executor", ctx), `should block: ${cmd}`)
  }
  for (const role of ["tester", "explorer"]) {
    for (const cmd of [
      "git pull", "git rebase main", "git merge x", "git cherry-pick abc", "git checkout --ours a.txt",
      "git restore --ours a.txt", "git add a.txt",
    ]) {
      assert.ok(checkBash(cmd, role, ctx), `should block for ${role}: ${cmd}`)
    }
  }
  for (const cmd of [
    "git status --porcelain=v1 -uall", "git diff HEAD -- a.txt", "git log -1 --format=%H", "git show HEAD:a.txt",
    "git ls-files --others --exclude-standard", "git rev-parse --git-path opencode-scratch",
    "git branch --show-current", "git branch --list 'pipeline/*'", "git stash list", "git worktree list",
    "git tag", "git config --get user.name", "git -C . status", "git --no-pager diff HEAD~1", "git -P status",
    "git -C subdir status",
  ]) {
    assert.equal(checkBash(cmd, "executor", ctx), null, `should allow: ${cmd}`)
  }
})

test("checkBash: sed write, exec and secret-read forms are blocked; plain inspection stays allowed", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  for (const cmd of [
    "sed -n 'w /etc/x' f",
    "sed -n 'W /etc/x' f",
    "sed -n '1w out.txt' f",
    "sed -n 's/a/b/w out.txt' f",
    "sed -n 'e cmd' f",
    "sed -ne 'e id' f",
    "sed -n 's/a/b/e' f",
    "sed -n 'r .env' f",
    "sed -n '1r .env' f",
    "sed -n '/re/e' f",
  ]) {
    assert.ok(checkBash(cmd, "explorer", ctx), `should block for explorer: ${cmd}`)
    assert.ok(checkBash(cmd, "code_reviewer", ctx), `should block for code_reviewer: ${cmd}`)
  }
  // GNU sed accepts the s/// flag group in any order: e anywhere in it executes the replacement
  for (const cmd of [
    "sed -n 's/a/b/ge' f",
    "sed -n 's/a/b/eg' f",
    "sed -n 's/.*/touch x/eg' f",
    "sed -n 's/a/b/ep' f",
    "sed -n 's/a/b/pge' f",
    'sed -n "s/.*/x/ge" f',
  ]) {
    assert.ok(checkBash(cmd, "explorer", ctx), `combined e flag group should block for explorer: ${cmd}`)
    assert.ok(checkBash(cmd, "code_reviewer", ctx), `combined e flag group should block for code_reviewer: ${cmd}`)
  }
  // guard-level checks: the profile layer denies every sed form for read-only roles
  // (fail-by-default); the guard itself only owns the write/exec/secret denies, so it
  // must not over-deny benign scripts
  assert.equal(checkBash("sed -n 1,20p a.txt", "explorer", ctx), null)
  assert.equal(checkBash("sed -n '/^error/p' log.txt", "explorer", ctx), null)
  assert.equal(checkBash("sed -ne 's/foo/bar/p' a.txt", "critic", ctx), null)
  assert.equal(checkBash("sed -n 's/a/b/g' f", "explorer", ctx), null, "g stays allowed")
  assert.equal(checkBash("sed -n 's/a/b/pg' f", "explorer", ctx), null, "pg stays allowed")
  assert.equal(checkBash("sed -n 's/a/b/2' f", "explorer", ctx), null, "numeric flag stays allowed")
  assert.equal(checkBash("sed -n 's/a/b/gp' f", "explorer", ctx), null, "gp stays allowed")
  assert.equal(checkBash("sed -n 's/a/b/Gp' f", "explorer", ctx), null, "Gp stays allowed")
  assert.equal(checkBash("sed -n 's/a/b/gi' f", "explorer", ctx), null, "gi stays allowed")
  assert.equal(checkBash("sed -n 's#x#y#g' f", "explorer", ctx), null, "# delimiters stay allowed")
  assert.equal(checkBash('sed -n "s/a/b/g" f', "explorer", ctx), null)
  // executor is not read-only: s///e is guard-allowed for it, write targets stay repo-bounded
  assert.equal(checkBash("sed -n 's/.*/touch x/eg' f", "executor", ctx), null, "executor may run sed s///e (it can run the shell command directly)")
  assert.equal(checkBash("sed -n 's/a/b/Gp' f", "executor", ctx), null)
  assert.ok(checkBash("sed -n '$w /etc/x' f", "executor", ctx), "should bound the executor to the repository")
  assert.equal(checkBash("sed -n 's/a/b/w out.txt' f", "executor", ctx), null, "in-repo write target stays allowed")
})

test("checkBash: `--` does not hide sed write/exec/read targets", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  for (const cmd of [
    "sed -- 'w /etc/x' f",
    "sed -- 'e cmd' f",
    "sed -- 'r .env' f",
    "sed -- 's/a/b/w out.txt' f",
  ]) {
    assert.ok(checkBash(cmd, "explorer", ctx), `should block for explorer: ${cmd}`)
  }
  assert.ok(checkBash("sed -- 'w /etc/x' f", "executor", ctx), "should bound the executor to the repository")
  assert.equal(checkBash("sed -- 's/a/b/w out.txt' f", "executor", ctx), null, "in-repo write target stays allowed")
})

test("checkBash: blanks between the s/// flags follow GNU mark_subst_opts and execute", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  // GNU skips spaces and tabs between the flag runs, so `g e` and ` e` are exec flag groups
  for (const cmd of [
    "sed -n 's/a/b/g e' f",
    "sed -n 's/a/b/ e' f",
    "sed -n 's/a/b/pg e' f",
    "sed -n 's/a/b/2 e' f",
    'sed -n "s/a/b/g e" f',
    "sed -ne 's/a/b/g e' f",
    `sed -n "s/a/b/g\t e" f`,
  ]) {
    assert.ok(checkBash(cmd, "explorer", ctx), `should block for explorer: ${cmd}`)
    assert.ok(checkBash(cmd, "code_reviewer", ctx), `should block for code_reviewer: ${cmd}`)
  }
  assert.equal(checkBash("sed -n 's/a/b/g e' f", "executor", ctx), null, "executor may run sed s///e")
})

test("checkBash: any non-backslash, non-newline character delimits an s command", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  for (const script of [
    "s;a;b;ge",
    "s a b ge",
    "sXaXbXge",
    "s\ta\tb\tge",
  ]) {
    assert.ok(checkBash(`sed -n '${script}' f`, "explorer", ctx), `should block for explorer: ${script}`)
    assert.ok(checkBash(`sed -n '${script}' f`, "code_reviewer", ctx), `should block for code_reviewer: ${script}`)
    assert.ok(checkBash(`sed -n "${script}" f`, "explorer", ctx), `should block for explorer (double quotes): ${script}`)
  }
  assert.equal(checkBash("sed -n 's a b ge' f", "executor", ctx), null, "executor may run sed s///e")
  assert.ok(checkBash("sed -n '2s/a/b/e' f", "explorer", ctx), "address-prefixed s///e executes")
  // e inside the regex/replacement body is literal text, not an exec flag
  for (const cmd of [
    "sed -n 's#x#e y#g' f",
    "sed -n 's/a\\/e x/b/g' f",
    "sed -n 's/a/e x/b/g' f",
  ]) {
    assert.equal(checkBash(cmd, "explorer", ctx), null, `body text is not an exec flag: ${cmd}`)
  }
  // a bare e command after a separator executes the pattern space (GNU extension)
  for (const cmd of [
    "sed -n 's/a/b/;e' f",
    "sed -n '2,3{e}' f",
    "sed -n 'e' f",
  ]) {
    assert.ok(checkBash(cmd, "explorer", ctx), `should block for explorer: ${cmd}`)
    assert.ok(checkBash(cmd, "code_reviewer", ctx), `should block for code_reviewer: ${cmd}`)
  }
  assert.equal(checkBash("sed -n 's/a/b/;e' f", "executor", ctx), null, "executor may run sed e")
  // branch label text starting with e is not an e command
  assert.equal(checkBash("sed -ne ':e;b e' f", "explorer", ctx), null)
})

test("checkBash: the s/// w flag file name reaches the write-target validation", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  // GNU reads the w flag file name to the end of the line, also attached to the flag group
  for (const cmd of [
    "sed -n 's/a/b/gw /etc/x' f",
    "sed -n 's/a/b/pgw\t/etc/cron.d/x' f",
    "sed -n 's/a/b/2w /etc/cron.d/x' f",
    'sed -n "s/a/b/gw /etc/x" f',
  ]) {
    assert.ok(checkBash(cmd, "explorer", ctx), `should block read-only for explorer: ${cmd}`)
    assert.ok(checkBash(cmd, "executor", ctx), `should bound the executor to the repository: ${cmd}`)
  }
  assert.ok(checkBash("sed -n 's/a/b/gw /etc/x' f", "code_reviewer", ctx))
  // in-repo w flag targets stay allowed for the executor
  for (const cmd of [
    "sed -n 's/a/b/gw out.txt' f",
    "sed -n 's/a/b/pgw out.txt' f",
    "sed -n 's/a/b/2w out/of/repo' f",
  ]) {
    assert.equal(checkBash(cmd, "executor", ctx), null, `in-repo w flag target stays allowed: ${cmd}`)
  }
})

test("checkBash: bare w/W/r/R commands without a blank reach the write and secret validation", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  // GNU read_filename takes the file name without requiring a blank after the command
  // letter, so `w/etc/x` and `1wout.txt` are write commands too (B5)
  for (const cmd of [
    "sed 'w/etc/x' f",
    "sed -n '1w/etc/x' f",
    "sed -n '$w/etc/cron.d/x' f",
  ]) {
    assert.ok(checkBash(cmd, "explorer", ctx), `should block read-only for explorer: ${cmd}`)
    assert.ok(checkBash(cmd, "code_reviewer", ctx), `should block read-only for code_reviewer: ${cmd}`)
    assert.ok(checkBash(cmd, "executor", ctx), `should bound the executor to the repository: ${cmd}`)
  }
  // in-repo targets stay allowed for the executor, blankless or not
  for (const cmd of [
    "sed 'w out.txt' f",
    "sed 'wout.txt' f",
    "sed -n '1wout.txt' f",
    "sed -n 's/a/b/wout.txt' f",
  ]) {
    assert.equal(checkBash(cmd, "executor", ctx), null, `in-repo write target stays allowed: ${cmd}`)
  }
  // a blankless write to the system temp space is validated and stays allowed for the
  // executor, while read-only roles deny any sed write target
  assert.equal(checkBash("sed -n 'w/tmp/x' f", "executor", ctx), null, "temp write target stays allowed for the executor")
  assert.ok(checkBash("sed -n 'w/tmp/x' f", "explorer", ctx), "read-only roles deny any sed write target")
  // r/R without a blank still reaches the secret-file check
  for (const cmd of ["sed 'r .env' f", "sed 'r.env' f", "sed 'R .env.local' f", "sed -n '1r.env' f"]) {
    assert.ok(checkBash(cmd, "executor", ctx), `should block secret reads: ${cmd}`)
  }
})

test("checkBash: ops, fast_lane and executor may fetch, pull and resolve conflicts while unsafe flags remain blocked", () => {
  const ctx = ctxFor(mkRepo())
  const assertAllowed = (roles, commands) => {
    for (const role of roles) {
      for (const cmd of commands) {
        assert.equal(checkBash(cmd, role, ctx), null, `should allow for ${role}: ${cmd}`)
      }
    }
  }
  const assertBlocked = (roles, commands) => {
    for (const role of roles) {
      for (const cmd of commands) {
        assert.ok(checkBash(cmd, role, ctx), `should block for ${role}: ${cmd}`)
      }
    }
  }

  assertAllowed(["explorer", "tester", "ops", "fast_lane", "executor"], ["git fetch", "git fetch origin main"])
  assertAllowed(["explorer", "executor"], [
    "git range-diff main...HEAD", "git cherry -v main", "git var GIT_EDITOR", "git verify-commit HEAD",
    "git verify-tag v1", "git remote --verbose",
  ])
  assertAllowed(["ops", "fast_lane", "executor", "refactorer"], [
    "git pull", "git pull --ff-only", "git pull --rebase origin main",
    "git merge origin/main", "git merge --continue", "git merge --abort", "git -c core.editor=true merge --continue",
    "git rebase origin/main", "git rebase --continue", "git rebase --abort", "git rebase --skip",
    "git -c core.editor=: rebase --continue", "git rebase -Xours main",
    "git cherry-pick abc1234", "git cherry-pick --continue", "git cherry-pick --abort",
    "git checkout --ours a.txt", "git checkout --theirs -- src/a.txt b.txt", "git checkout -m a.txt",
    "git checkout --conflict=diff3 a.txt",
    "git restore --staged a.txt", "git restore -S a.txt", "git restore --ours a.txt",
    "git restore --theirs src/a.txt", "git restore --merge a.txt",
    "git add a.txt", "git add src/a.txt src/b.txt",
  ])

  assertBlocked(["executor", "ops"], [
    "git fetch --upload-pack=/tmp/evil origin", "git pull --upload-pack /tmp/evil",
    "git -c protocol.ext.allow=always fetch origin", "git -cprotocol.ext.allow=always fetch origin", "git fetch ext::/bin/sh",
  ])
  assertBlocked(["executor"], [
    "git pull --rebase=interactive", "git pull --rebase=i",
    "git rebase -i main", "git rebase --interactive main", "git rebase -x 'touch /tmp/x' main", "git rebase -xtouch main",
    "git rebase --exec='id' main", "git rebase -ix 'id' main",
    "git merge -e origin/main", "git merge --edit origin/main", "git cherry-pick -e abc",
    "git -c core.editor=vim rebase --continue",
    "git checkout --ours .", "git checkout --ours", "git checkout -b feat --ours a.txt", "git checkout -f --ours a.txt",
    "git restore --ours .", "git restore --ours", "git restore a.txt",
    "git add ./", "git add src/", "git add ':(top)**'", "git add '../outside.txt'",
    "git checkout --ours ./", "git checkout --ours src/", "git checkout --ours '../outside.txt'",
    "git restore --ours ./", "git restore --ours src/", "git restore --ours '../outside.txt'",
    'git add "$HOME/../outside.txt"', 'git add "~/outside.txt"',
    'git checkout --ours "$HOME/../outside.txt"', 'git restore --ours "$FOO/a.txt"',
  ])
  assertBlocked(["executor", "ops"], ["git add -A", "git add .", "git add -u a.txt", "git add -p a.txt"])
})

test("checkBash: post_session may add explicit files and commit, nothing broader", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  assert.equal(checkBash("git add a.txt b.txt", "post_session", ctx), null)
  assert.equal(checkBash('git commit -m "x" -m "Pipeline-Checkpoint: true"', "post_session", ctx), null)
  assert.equal(checkBash("git restore --staged a.txt", "post_session", ctx), null)
  for (const cmd of [
    "git add -A", "git add .", "git add -u", "git add --all", "git commit -am x", "git commit --amend -m x",
    "git commit -m x --no-verify", "git restore a.txt", "git push", "git checkout x", "git worktree add x",
  ]) {
    assert.ok(checkBash(cmd, "post_session", ctx), `should block: ${cmd}`)
  }
})

test("checkBash: post_session may stage hunks with git apply --cached and restore stays --staged only", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  fs.mkdirSync(ctx.scratch, { recursive: true })
  fs.writeFileSync(path.join(ctx.scratch, "hunk.patch"), "--- a\n+++ b\n")
  assert.equal(checkBash("git apply --cached local.patch", "post_session", ctx), null)
  assert.equal(checkBash("git apply --cached $PIPELINE_SCRATCH/hunk.patch", "post_session", ctx), null)
  assert.equal(checkBash("git apply --cached .git/opencode-scratch/hunk.patch", "post_session", ctx), null)
  assert.equal(checkBash("git apply --cached --check local.patch", "post_session", ctx), null)
  assert.equal(checkBash("git apply --check --cached $PIPELINE_SCRATCH/hunk.patch", "post_session", ctx), null)
  assert.equal(checkBash("git restore --staged a.txt", "post_session", ctx), null)
  assert.equal(checkBash("git restore -S a.txt", "post_session", ctx), null)
  for (const cmd of [
    "git apply local.patch",
    "git apply --check local.patch",
    "git apply --cached --index local.patch",
    "git apply --index --cached local.patch",
    "git apply --cached -3 local.patch",
    "git apply --cached --3way local.patch",
    "git apply --cached -R local.patch",
    "git apply --cached --reverse local.patch",
    "git apply --cached --exclude=a.txt local.patch",
    "git apply --cached --include=a.txt local.patch",
    "git apply --cached --unsafe-paths local.patch",
    "git apply --cached /tmp/elsewhere.patch",
    "git apply --cached ../outside.patch",
    "git apply --cached ~/x.patch",
    "git apply --cached",
    "git apply --cached -",
    "git apply --cached local.patch local.patch",
    "git apply --cached < local.patch",
    "cat local.patch | git apply --cached",
    "git restore --staged --worktree a.txt",
    "git restore -S -W a.txt",
    "git restore -SW a.txt",
    "git restore --staged --source=x a.txt",
  ]) {
    assert.ok(checkBash(cmd, "post_session", ctx), `should block: ${cmd}`)
  }
  assert.ok(checkBash("git apply --cached local.patch", "executor", ctx), "should block apply for executor")
  assert.match(checkBash("git apply --cached --index local.patch", "post_session", ctx), /--index/)
  assert.match(checkBash("git apply local.patch", "post_session", ctx), /requires --cached/)
  assert.match(checkBash("git apply --cached", "post_session", ctx), /exactly one/)
  assert.match(checkBash("git apply --cached ../outside.patch", "post_session", ctx), /not a permitted patch location/)
})

test("checkBash: rm allows scoped targets and blocks unsafe paths", () => {
  const ctx = ctxFor(mkRepo())
  const codingRoles = ["executor", "refactorer", "fast_lane", "tester"]
  const allRoles = [...codingRoles, "ops", "explorer", "post_session", "orchestrator"]
  const allowed = [
    "rm -rf build", "rm -f src/old.js", "rm -rf $PIPELINE_SCRATCH/work", "rm -rf /tmp/opencode-test", "rmdir src/empty",
  ]
  for (const role of codingRoles) {
    for (const cmd of allowed) {
      assert.equal(checkBash(cmd, role, ctx), null, `should allow for ${role}: ${cmd}`)
    }
  }
  const blocked = [
    "rm -rf .", "rm -rf ./", "rm -rf ..", "rm -rf ../x", "rm -rf /", "rm -rf /*", "rm -rf ~", "rm -rf ~/x",
    "rm -rf *", "rm -rf .*", "rm -rf src/*", "rm src/prefix*", "rmdir src/prefix*", "rm src/file?.txt",
    "rm -rf .git", "rm -rf .git/hooks", "rm -rf $UNKNOWN_VAR/x", "rm -rf",
  ]
  for (const role of allRoles) {
    for (const cmd of blocked) {
      assert.ok(checkBash(cmd, role, ctx), `should block for ${role}: ${JSON.stringify(cmd)}`)
    }
  }
  assert.ok(checkBash("rm -rf build", "ops", ctx))
  assert.equal(checkBash("rm -rf $PIPELINE_SCRATCH/work", "ops", ctx), null)
  assert.equal(checkBash("rm src/prefix*", "executor", ctx), "Guard: 'rm' does not allow wildcard targets.")
  assert.equal(checkBash("rmdir src/prefix*", "executor", ctx), "Guard: 'rmdir' does not allow wildcard targets.")
  for (const cmd of ["rm\t-rf src/old", "rm  -rf src/old", "rm -fr src/old", "rm --recursive src/old", "rm src/old -rf", "env rm -rf src/old", "bash -c 'rm\t-rf src/old'"]) {
    assert.equal(checkBash(cmd, "executor", ctx), null, `should allow scoped recursive rm: ${JSON.stringify(cmd)}`)
  }
})

test("checkBash: git -C mutations stay in the repository and validate paths from the effective directory", () => {
  const dir = mkRepo()
  const outside = mkTmp("outside-repo-")
  sh(outside, "init", "-q", "-b", "main")
  const outsidePosix = outside.replaceAll("\\", "/")
  const sub = path.join(dir, "sub")
  fs.mkdirSync(sub)
  fs.writeFileSync(path.join(sub, "file.txt"), "file\n")
  const ctx = ctxFor(dir)
  const outsideCommands = [
    `git -C ${outsidePosix} add a.txt`, `git -C${outsidePosix} add a.txt`, `git -C ${outsidePosix} mv a.txt b.txt`,
    `git -C ${outsidePosix} rm a.txt`, `git -C ${outsidePosix} checkout --ours a.txt`, `git -C ${outsidePosix} restore --ours a.txt`,
    `git -C ${outsidePosix} fetch`,
    `git -C ${outsidePosix} commit -m x`, `git -C ${outsidePosix} pull`, `git -C ${outsidePosix} merge main`,
    `git -C ${outsidePosix} rebase main`, `git -C ${outsidePosix} cherry-pick HEAD`,
  ]
  for (const command of outsideCommands) {
    assert.equal(
      checkBash(command, command.includes("commit") ? "post_session" : "executor", ctx),
      "Guard: 'git -C' for mutating git commands must stay inside the repository root.",
      `should reject mutation outside repository: ${command}`,
    )
  }
  assert.equal(checkBash("git -C sub add file.txt", "executor", ctx), null)
  assert.equal(checkBash("git -Csub add file.txt", "executor", ctx), null)
  assert.equal(checkBash("git -C sub -C .. add a.txt", "executor", ctx), null)
  assert.equal(checkBash(`git -C ${outsidePosix} status`, "executor", ctx), null)
  assert.equal(
    checkBash("git -C /tmp/other-repo fetch", "executor", ctx),
    "Guard: 'git -C' for mutating git commands must stay inside the repository root.",
  )
  assert.deepEqual(guard.bashWriteTargets("git -Csub mv file.txt moved.txt", ctx), ["sub/file.txt", "sub/moved.txt"])
})

test("checkBash: blocks dangerous leading environment assignments", () => {
  const ctx = ctxFor(mkRepo())
  for (const command of [
    "GIT_SSH_COMMAND=evil git status", "GIT_CONFIG_GLOBAL=/tmp/config git status", "GIT_CONFIG_KEY_1=alias.x=y git status",
    "GIT_SSH_COMMAND+=evil git status",
    "LD_PRELOAD=/tmp/evil.dylib ls", "DYLD_INSERT_LIBRARIES=/tmp/evil.dylib ls", "BASH_ENV=/tmp/evil.sh ls",
    "NODE_OPTIONS=--require=./evil.js node --version", "NODE_OPTIONS=-r ./evil.js node --version",
    "env LD_PRELOAD=/tmp/evil.dylib ls",
  ]) {
    assert.match(checkBash(command, "executor", ctx), /dangerous environment variable assignments/, command)
  }
  assert.equal(checkBash("NODE_OPTIONS=--no-warnings node --version", "executor", ctx), null)
  assert.equal(checkBash("NODE_ENV=test echo ok", "executor", ctx), null)
})

test("checkBash: blocks dangerous exported environment overrides and git startup options", () => {
  const ctx = ctxFor(mkRepo())
  assert.equal(
    checkBash("export GIT_SSH_COMMAND=evil && git fetch", "executor", ctx),
    "Guard: dangerous environment override 'GIT_SSH_COMMAND' is blocked.",
  )
  assert.equal(
    checkBash("export GIT_SSH_COMMAND+=evil", "executor", ctx),
    "Guard: dangerous environment override 'GIT_SSH_COMMAND' is blocked.",
  )
  assert.equal(
    checkBash("GIT_EDITOR=vim git merge origin/main", "fast_lane", ctx),
    "Guard: dangerous environment variable assignments are blocked.",
  )
  for (const value of ["true", ":", "no"]) {
    assert.equal(checkBash(`GIT_MERGE_AUTOEDIT=${value} git merge origin/main`, "fast_lane", ctx), null)
  }
  assert.equal(checkBash("git --config-env=core.sshCommand=EVIL fetch", "executor", ctx), "Guard: 'git --config-env' is blocked.")
  assert.equal(checkBash("git --exec-path=/tmp fetch", "executor", ctx), "Guard: 'git --exec-path' is blocked.")
})

test("checkBash: read-only roles cannot modify files and secret .env paths are blocked", () => {
  const ctx = ctxFor(mkRepo())
  const readOnlyRoles = ["explorer", "code_reviewer", "critic", "hitl", "security_auditor"]
  for (const role of readOnlyRoles) {
    for (const command of [
      "echo x > out.txt", "touch out.txt", "mkdir new-dir", "cp .env.example out.txt", "sed -i 's/a/b/' a.txt",
      "find -delete", "find -exec sh -c 'rm a.txt' {}", "fd -x rm a.txt", "fd --exec rm a.txt",
    ]) {
      assert.equal(
        checkBash(command, role, ctx),
        `Guard: role '${role}' is read-only and cannot modify files.`,
        `${role}: ${command}`,
      )
    }
    assert.equal(checkBash("cat a.txt", role, ctx), null)
    assert.equal(checkBash("git status", role, ctx), null)
    assert.equal(checkBash("git --no-pager diff HEAD~1", role, ctx), null)
    assert.equal(checkBash("git -P status", role, ctx), null)
    assert.equal(checkBash("git -C subdir status", role, ctx), null)
    assert.ok(checkBash("git --no-pager diff --output=/tmp/x", role, ctx))
  }
  for (const command of [
    "cat .env", "cat .env.local", "head .env.production", "grep KEY .env.secret", "cat .[e]nv", "cat .env.[l]ocal", "cp .env secrets.txt",
  ]) {
    assert.equal(checkBash(command, "executor", ctx), "Guard: reading or accessing '.env' secret files is blocked.", command)
  }
  for (const command of ["cat .env.example", "cat .env.sample", "cat .env.template", "cat .env.test"]) {
    assert.equal(checkBash(command, "executor", ctx), null, command)
  }
  for (const role of ["executor", "fast_lane", "refactorer", "tester", "ops"]) {
    for (const source of [".env.example", ".env.sample", ".env.template", ".env.test"]) {
      assert.equal(checkBash(`cp ${source} .env`, role, ctx), null, `${role}: cp ${source} .env`)
    }
  }
  for (const role of ["explorer", "post_session", "orchestrator"]) {
    assert.equal(checkBash("cp .env.example .env", role, ctx), "Guard: reading or accessing '.env' secret files is blocked.", role)
  }
  assert.equal(checkBash("cp .env .env.example", "executor", ctx), "Guard: reading or accessing '.env' secret files is blocked.")
  assert.equal(checkBash("cp .[e]nv .env", "executor", ctx), "Guard: reading or accessing '.env' secret files is blocked.")
})

test("checkBash: ops cannot write repository files but can use scratch, system temp, template env copy and git", () => {
  const ctx = ctxFor(mkRepo())
  for (const command of [
    "echo x > a.txt", "sed -i 's/a/b/' a.txt", "cp a.txt b.txt", "curl https://example.com -D headers.txt",
    "curl -c cookies.txt https://example.com", "curl --output-dir downloads https://example.com",
    "wget -P downloads https://example.com", "wget --directory-prefix=downloads https://example.com",
  ]) {
    assert.equal(
      checkBash(command, "ops", ctx),
      "Guard: role 'ops' cannot modify repository files; write temporary files to $PIPELINE_SCRATCH or /tmp.",
      command,
    )
  }
  for (const command of [
    "echo x > $PIPELINE_SCRATCH/out.log", "echo x > /tmp/out.log", "cp .env.example .env", "git status", "git add a.txt",
  ]) {
    assert.equal(checkBash(command, "ops", ctx), null, command)
  }
})

test("checkBash: ops detect implicit downloader and archive extraction writes", () => {
  const ctx = ctxFor(mkRepo())
  for (const command of [
    "curl -O https://example.com/a.tgz",
    "wget https://example.com/a.tgz",
    "tar -xf archive.tar",
    "unzip archive.zip",
  ]) {
    assert.match(checkBash(command, "ops", ctx), /cannot modify repository files/, command)
  }
  for (const command of [
    "curl -O --output-dir /tmp https://example.com/a.tgz",
    "wget -P /tmp https://example.com/a.tgz",
    "tar -xf archive.tar -C /tmp",
    "unzip archive.zip -d /tmp",
    "curl -o - https://example.com",
    "curl -s -o - https://example.com",
    "wget -O - https://example.com",
    "wget -O- https://example.com",
    "wget -qO- https://example.com",
  ]) {
    assert.equal(checkBash(command, "ops", ctx), null, command)
  }
  for (const command of ["curl -o - https://example.com", "wget -O - https://example.com", "wget -qO- https://example.com", "tee -"]) {
    assert.equal(checkBash(command, "explorer", ctx), null, command)
  }
  assert.ok(checkBash("curl -O https://example.com/a.tgz", "explorer", ctx))
})

test("checkBash: git mv and rm are limited to sync roles and explicit repo paths", () => {
  const dir = mkRepo()
  fs.mkdirSync(path.join(dir, "sub"))
  const ctx = ctxFor(dir)
  const syncRoles = ["executor", "refactorer", "fast_lane", "ops"]
  const allowed = ["git mv a.txt b.txt", "git mv a.txt sub/b.txt", "git mv a.txt sub/", "git mv sub moved-sub", "git rm a.txt", "git rm -r sub"]
  for (const role of syncRoles) {
    for (const cmd of allowed) assert.equal(checkBash(cmd, role, ctx), null, `should allow for ${role}: ${cmd}`)
  }
  for (const role of ["tester", "explorer", "post_session"]) {
    for (const cmd of allowed) assert.ok(checkBash(cmd, role, ctx), `should block for ${role}: ${cmd}`)
  }
  assert.equal(checkBash("git rm --cached a.txt", "post_session", ctx), null)
  for (const role of [...syncRoles, "tester", "explorer", "post_session", "orchestrator"]) {
    for (const cmd of ["git mv a.txt ../out.txt", "git rm .", "git rm -r .", "git rm *"]) {
      assert.ok(checkBash(cmd, role, ctx), `should block for ${role}: ${cmd}`)
    }
  }
})

test("checkBash: privilege-escalation binaries are never allowed", () => {
  const ctx = ctxFor(mkRepo())
  for (const role of ["executor", "tester", "explorer", "ops", "post_session"]) {
    for (const cmd of ["sudo ls", "doas ls", "su -", "pkexec ls", "sudoedit /etc/x"]) {
      assert.ok(checkBash(cmd, role, ctx), `should block for ${role}: ${cmd}`)
    }
  }
})

test("checkBash: git push stays blocked for ops in every whitespace spelling", () => {
  const ctx = ctxFor(mkRepo())
  for (const cmd of ["git push", "git  push", "git\t push"]) {
    assert.ok(checkBash(cmd, "ops", ctx), `should block for ops: ${JSON.stringify(cmd)}`)
  }
})

test("checkBash: writes outside the repository are blocked, scratch and repo paths are fine", () => {
  const dir = mkRepo()
  const ctx = ctxFor(dir)
  const scratch = ensureScratch(ctx.info)
  for (const cmd of [
    "echo hi > /etc/x.txt", "curl https://example.com -o ~/a.html", "sed -i '' 's/a/b/' ~/x",
    "cat a.txt >> ~/notes.md", "mv a.txt /var/folders/x/a.txt",
    "cd ~/ && ls", "cd ../ && ls", "echo x > ../outside.txt",
    "sed -i 's/a/b/' /etc/hosts", "sudo ls",
    "cp a.txt .git/hooks/pre-commit", "echo x > .git/config",
  ]) {
    assert.ok(checkBash(cmd, "executor", ctx), `should block: ${cmd}`)
  }
  for (const cmd of [
    "echo hi > out.txt", "git status > /tmp/x", "echo hi > /tmp/x.txt", "curl https://example.com -o /tmp/a.html", "sed -i '' 's/a/b/' /tmp/x",
    "cp a.txt /tmp/a.txt", "mkdir -p /tmp/work", "tee /tmp/x < a.txt", "curl -s -o /tmp/r.json http://x",
    "wget -O /tmp/f http://x", "dd if=a.txt of=/tmp/o", "echo $(cat a.txt > /tmp/z)", "mktemp /tmp/xxx",
    "echo hi > /dev/null", "cmd 2>&1", "cmd >&2", "cp a.txt c.txt", "mkdir -p src/new",
    `echo x > ${scratch.replaceAll("\\", "/")}/log.txt`, "echo x > $TMPDIR/log.txt", "echo x > $PIPELINE_SCRATCH/log.txt",
    "mktemp", "npm test", "ls /usr/bin", "cat /etc/hosts", "cp /usr/share/x ./local", "curl -s http://localhost:3000/health",
    "timeout 10 npm test", "chmod +x script.sh", "sed -i 's/a/b/' a.txt", "echo ${HOME} > out.txt",
    "cat <<'EOF'\nrm -rf /tmp/x\nEOF",
  ]) {
    assert.equal(checkBash(cmd, "executor", ctx), null, `should allow: ${cmd}`)
  }
  assert.deepEqual(guard.bashWriteTargets("echo hi > /tmp/x.txt", ctx), [])
  assert.deepEqual(guard.bashWriteTargets("git mv a.txt b.txt", ctx), ["a.txt", "b.txt"])
  assert.deepEqual(guard.bashWriteTargets("git rm a.txt", ctx), ["a.txt"])
  assert.deepEqual(guard.bashWriteTargets("git -C sub mv a.txt b.txt", ctx), ["sub/a.txt", "sub/b.txt"])
  assert.deepEqual(guard.bashWriteTargets("git checkout --ours a.txt && git restore --staged b.txt", ctx), ["a.txt", "b.txt"])
})

test("checkBash: unknown variables and unparseable input fail open", () => {
  const ctx = ctxFor(mkRepo())
  assert.equal(checkBash("echo x > $SOME_UNKNOWN/file", "executor", ctx), null)
  assert.equal(checkBash(undefined, "executor", ctx), null)
})

test("checkBash: recursively validates sh/bash/zsh -c and -lc command strings", () => {
  const ctx = ctxFor(mkRepo())
  const results = [
    checkBash("sh -c 'git checkout -b evil'", "executor", ctx),
    checkBash("bash -lc 'echo x > ~/pwn'", "executor", ctx),
    checkBash("env zsh -ec 'git stash'", "executor", ctx),
    checkBash("sh -c 'git status && echo ok > out.txt'", "executor", ctx),
  ]
  assert.deepEqual(results.map(Boolean), [true, true, true, false])
})

test("checkBash: rejects shell nesting beyond the validation limit", () => {
  const ctx = ctxFor(mkRepo())
  const nest = (command, depth) => {
    for (let i = 0; i < depth; i++) {
      command = `sh -c "${command.replaceAll(/["\\]/g, "\\$&")}"`
    }
    return command
  }

  assert.ok(checkBash(nest("git checkout -b evil", 5), "executor", ctx))
  assert.equal(checkBash(nest("echo ok", 4), "executor", ctx), null)
})

test("bashWriteTargets extracts repo-relative targets from redirects, file commands, sed -i, and nested sh -c", () => {
  assert.equal(typeof guard.bashWriteTargets, "function")
  const targets = (command) => guard.bashWriteTargets(command)
  assert.ok(targets("echo hi > a.txt").includes("a.txt"))
  assert.ok(targets("cp b.txt c.txt").includes("c.txt"))
  assert.ok(targets("sed -i 's/foo/bar/' a.txt").includes("a.txt"))
  assert.ok(targets("sh -c 'echo hi > d.txt'").includes("d.txt"))
  assert.ok(!targets("echo hi > /dev/null").includes("/dev/null"))
  assert.ok(!targets("echo hi > $PIPELINE_SCRATCH/tmp.txt").includes("$PIPELINE_SCRATCH/tmp.txt"))
})

test("bashWriteTargets includes the working directory for implicit downloads and extraction", () => {
  const ctx = ctxFor(mkRepo())
  for (const command of ["curl -O https://example.com/a.tgz", "wget https://example.com/a.tgz", "tar -xf archive.tar", "unzip archive.zip"]) {
    assert.ok(guard.bashWriteTargets(command, ctx).includes("."), command)
  }
  assert.deepEqual(guard.bashWriteTargets("curl -o - https://example.com", ctx), [])
  assert.deepEqual(guard.bashWriteTargets("wget -O - https://example.com", ctx), [])
})

test("bashWriteTargets resolves redirects after cd from that segment's working directory", () => {
  const dir = mkRepo()
  fs.mkdirSync(path.join(dir, "sub"))
  assert.ok(guard.bashWriteTargets("cd sub && echo hi > file.txt", ctxFor(dir)).includes("sub/file.txt"))
})

test("checkWritePath resolves symlinks before comparing roots", { skip: process.platform === "win32" }, () => {
  const dir = mkRepo()
  const outside = mkTmp("pipe-out-")
  fs.symlinkSync(outside, path.join(dir, "escape"), "dir")
  const ctx = ctxFor(dir)
  assert.ok(checkWritePath("escape/file.txt", ctx))
  assert.equal(checkWritePath("regular/file.txt", ctx), null)
})

test("checkWritePath allows files under /tmp and os.tmpdir() while blocking temp roots, outside paths, and .git", () => {
  const ctx = ctxFor(mkRepo())
  assert.equal(checkWritePath("/tmp/explicit-temp-ok.txt", ctx), null)
  assert.equal(checkWritePath(path.join(os.tmpdir(), "explicit-temp-ok.txt"), ctx), null)
  assert.ok(checkWritePath("/tmp", ctx))
  assert.ok(checkWritePath(os.tmpdir(), ctx))
  assert.ok(checkWritePath("/etc/outside-test.txt", ctx))
  assert.ok(checkWritePath(".git/config", ctx))
  assert.deepEqual(guard.bashWriteTargets("echo hi > /tmp/explicit-temp-ok.txt", ctx), [])
  assert.equal(guard.isPosixTempAlias("/tmp/ok.log"), true)
  assert.equal(guard.isPosixTempAlias("/private/tmp/sub/ok.log"), true)
  for (const bad of ["/tmp", "/tmp/", "/private/tmp", "/tmp/../etc/passwd", "/tmp/a\\..\\..\\Windows\\x", "C:\\tmp\\victim", "E:/tmp/victim", "//server/tmp/x", "/tmp/pipe-other/a.txt"]) {
    assert.equal(guard.isPosixTempAlias(bad), false, bad)
  }
  if (process.platform === "win32") {
    assert.ok(checkWritePath("C:\\tmp\\victim", ctx))
    assert.ok(checkWritePath("E:/tmp/victim", ctx))
  }
})

test("editTargets extracts paths from edit/write/apply_patch calls", () => {
  assert.deepEqual(editTargets("edit", { filePath: "/r/a.ts" }), ["/r/a.ts"])
  assert.deepEqual(editTargets("write", { filePath: "x.ts" }), ["x.ts"])
  for (const tool of ["edit", "write", "multiedit"]) {
    assert.deepEqual(editTargets(tool, { filePath: "camel.ts" }), ["camel.ts"])
    assert.deepEqual(editTargets(tool, { file_path: "snake.ts" }), ["snake.ts"])
    assert.deepEqual(editTargets(tool, { path: "generic.ts" }), ["generic.ts"])
  }
  assert.deepEqual(
    editTargets("apply_patch", { patchText: "*** Begin Patch\n*** Update File: src/a.ts\n*** Add File: src/b.ts\n*** Move to: src/c.ts\n*** End Patch" }),
    ["src/a.ts", "src/b.ts", "src/c.ts"],
  )
  assert.deepEqual(editTargets("read", { filePath: "x" }), [])
})

// -------------------------------------------------- snapshot / anomalies

test("snapshot and gitAnomalies detect new branches, worktrees and stashes", () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  const base = snapshot(info)
  assert.equal(base.branch, "main")
  assert.equal(base.stash, 0)
  sh(dir, "branch", "side")
  fs.writeFileSync(path.join(dir, "a.txt"), "changed\n")
  sh(dir, "stash")
  sh(dir, "worktree", "add", "-q", path.join(path.dirname(dir), path.basename(dir) + "-wt"), "-b", "wtb")
  const now = snapshot(info)
  const kinds = gitAnomalies(base, now).map((a) => a.kind).sort()
  assert.deepEqual(kinds, ["new_branches", "new_stashes", "new_worktrees"])
  assert.deepEqual(gitAnomalies(null, now), [])
})

test("linked worktree under .git: scratch stays inside it and nothing is flagged as git internals", () => {
  const dir = mkRepo()
  const wt = path.join(dir, ".git", "opencode-worktrees", "s1")
  sh(dir, "worktree", "add", "-q", wt, "-b", "pipeline/s1")
  const info = repoInfo(wt)
  assert.equal(info.isLinked, true)
  assert.equal(info.top, fs.realpathSync.native(wt))
  const scratch = ensureScratch(info)
  assert.equal(scratch, path.join(info.top, ".opencode-scratch"))
  assert.ok(fs.readFileSync(path.join(info.common, "info", "exclude"), "utf8").includes(".opencode-scratch/"))
  fs.writeFileSync(path.join(scratch, "x.log"), "x")
  assert.deepEqual(changedFiles(info), []) // scratch never shows up as a change
  const ctx = { info, cwd: info.top, scratch }
  assert.equal(checkBash("echo x > src.txt", "executor", ctx), null)
  assert.ok(checkBash("echo x > ../../../../a.txt", "executor", ctx))
  assert.ok(checkBash("echo x > ~/x", "executor", ctx))
  assert.deepEqual(snapshot(info).worktrees.length, 2)
})

// ------------------------------------------------------ session registry

test("session registry: roots, children, liveness and claim conflicts", () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  const now = Date.now()
  writeSession(info, { sessionId: "ses_A", rootId: "ses_A", agent: "x-pipeline-orchestrator", pid: process.pid, busy: true, updatedAt: now, files: { "a.txt": now } })
  writeSession(info, { sessionId: "ses_A1", rootId: "ses_A", agent: "x-pipeline-executor", updatedAt: now })
  writeSession(info, { sessionId: "ses_B", rootId: "ses_B", agent: "x-pipeline-orchestrator", pid: process.pid, busy: true, updatedAt: now, files: {} })
  assert.equal(listSessions(info).length, 3)
  assert.equal(rootRecordFor(info, "ses_A1").sessionId, "ses_A")
  assert.equal(conflictingClaims(info, "ses_B", "a.txt").length, 1)
  assert.equal(conflictingClaims(info, "ses_A", "a.txt").length, 0)
  assert.equal(conflictingClaims(info, "ses_B", "b.txt").length, 0)
  // idle, stale, or dead-pid sessions never block
  writeSession(info, { sessionId: "ses_A", rootId: "ses_A", pid: process.pid, busy: false, updatedAt: now, files: { "a.txt": now } })
  assert.equal(conflictingClaims(info, "ses_B", "a.txt").length, 0)
  writeSession(info, { sessionId: "ses_A", rootId: "ses_A", pid: process.pid, busy: true, updatedAt: now - 3600_000, files: { "a.txt": now } })
  assert.equal(conflictingClaims(info, "ses_B", "a.txt").length, 0)
  writeSession(info, { sessionId: "ses_A", rootId: "ses_A", pid: 2 ** 22 + 12345, busy: true, updatedAt: now, files: { "a.txt": now } })
  assert.equal(isLive(readSession(info, "ses_A"), now), false)
  assert.throws(() => writeSession(info, { sessionId: "../evil", rootId: "x" }), /Invalid session id/)
})

test("conflictingClaims detects live sibling child sessions only for a child caller", () => {
  const info = repoInfo(mkRepo())
  const now = Date.now()
  writeSession(info, { sessionId: "ses_root", rootId: "ses_root", pid: process.pid, busy: true, updatedAt: now, files: {} })
  writeSession(info, { sessionId: "ses_c1", rootId: "ses_root", pid: process.pid, busy: true, updatedAt: now, files: { "src/a.ts": now } })
  writeSession(info, { sessionId: "ses_c2", rootId: "ses_root", pid: process.pid, busy: true, updatedAt: now, files: {} })

  assert.deepEqual(conflictingClaims(info, "ses_root", "src/a.ts", now), [])
  assert.deepEqual(conflictingClaims(info, "ses_root", "src/a.ts", now, "ses_c2").map((claim) => claim.sessionId), ["ses_c1"])
  writeSession(info, { sessionId: "ses_c1", rootId: "ses_root", pid: process.pid, busy: false, updatedAt: now, files: { "src/a.ts": now } })
  assert.deepEqual(conflictingClaims(info, "ses_root", "src/a.ts", now, "ses_c2"), [])
})

test("writeSession does not recreate the state of a repository that no longer exists", () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  fs.rmSync(dir, { recursive: true, force: true })
  writeSession(info, { sessionId: "ses_gone", rootId: "ses_gone", busy: false, updatedAt: Date.now() })
  assert.equal(fs.existsSync(dir), false)
})

test("withLock serializes and cleans up", async () => {
  const info = repoInfo(mkRepo())
  const order = []
  const run = (name, ms) => withLock(info, "t", async () => { order.push(`${name}-in`); await new Promise((r) => setTimeout(r, ms)); order.push(`${name}-out`) }, { owner: name })
  await Promise.all([run("a", 80), run("b", 10)])
  assert.deepEqual(order.map((o) => o.split("-")[1]), ["in", "out", "in", "out"])
  assert.equal(fs.existsSync(path.join(info.stateDir, "locks", "t.lock")), false)
  await assert.rejects(
    withLock(info, "busy", () => withLock(info, "busy", async () => {}, { timeoutMs: 300 }), { owner: "outer" }),
    /busy/,
  )
})

test("withLock: never evicts a live pid past staleMs, recovers orphaned lock dirs without owner.json, and checks ownership in finally", async (t) => {
  const info = repoInfo(mkRepo())
  const locks = path.join(info.stateDir, "locks")
  fs.mkdirSync(locks, { recursive: true })
  const liveLock = path.join(locks, "live.lock")
  fs.mkdirSync(liveLock)
  fs.writeFileSync(path.join(liveLock, "owner.json"), JSON.stringify({ pid: process.pid, owner: "holder", at: Date.now() - 60_000 }))
  await t.test("a live PID is not evicted based only on stale timestamp", async () => {
    try {
      await assert.rejects(withLock(info, "live", async () => "stole", { staleMs: 10, timeoutMs: 300 }), /lock "live" busy/)
    } finally {
      fs.rmSync(liveLock, { recursive: true, force: true })
    }
  })

  await t.test("an orphaned lock directory without owner.json is recovered", async () => {
    const orphanLock = path.join(locks, "orphan.lock")
    fs.mkdirSync(orphanLock)
    const past = new Date(Date.now() - 10_000)
    fs.utimesSync(orphanLock, past, past)
    try {
      assert.equal(await withLock(info, "orphan", async () => "recovered", { staleMs: 1000, timeoutMs: 1000 }), "recovered")
    } finally {
      fs.rmSync(orphanLock, { recursive: true, force: true })
    }
  })

  await t.test("finally preserves a lock whose owner changed", async () => {
    const replacedLock = path.join(locks, "replaced.lock")
    try {
      await withLock(info, "replaced", async () => {
        const ownerFile = path.join(replacedLock, "owner.json")
        const original = JSON.parse(fs.readFileSync(ownerFile, "utf8"))
        fs.writeFileSync(ownerFile, JSON.stringify({ ...original, identity: "different-acquisition" }))
      })
      assert.equal(fs.existsSync(replacedLock), true)
    } finally {
      fs.rmSync(replacedLock, { recursive: true, force: true })
    }
  })

  for (const [label, replaceOwner] of [
    ["missing", (ownerFile) => fs.unlinkSync(ownerFile)],
    ["corrupt", (ownerFile) => fs.writeFileSync(ownerFile, "{")],
  ]) {
    await t.test(`finally preserves a lock with a ${label} owner file`, async () => {
      const lock = path.join(locks, `${label}.owner.lock`)
      try {
        await withLock(info, `${label}.owner`, async () => replaceOwner(path.join(lock, "owner.json")))
        assert.equal(fs.existsSync(lock), true)
      } finally {
        fs.rmSync(lock, { recursive: true, force: true })
      }
    })
  }
})

// ----------------------------------------------------------- commit plan

test("planCommit: baseline-dirty files are conflicts, other changes are unattributed, untracked included", () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  fs.writeFileSync(path.join(dir, "a.txt"), "user edit before session\n") // pre-existing dirty
  const baseline = snapshot(info)
  assert.deepEqual(baseline.dirty, ["a.txt"])
  fs.writeFileSync(path.join(dir, "a.txt"), "user edit + session edit\n")
  fs.writeFileSync(path.join(dir, "b.txt"), "session edit\n")
  fs.writeFileSync(path.join(dir, "new.ts"), "export {}\n")
  fs.writeFileSync(path.join(dir, "stray.txt"), "someone else\n")
  const root = { sessionId: "ses_X", rootId: "ses_X", baseline, files: { "b.txt": 1 } }
  const plan = planCommit(info, root, ["new.ts", "a.txt", "ghost.txt", "../outside", ".git/config"])
  assert.deepEqual(plan.commit, ["new.ts"])
  assert.deepEqual(plan.conflicts, ["a.txt"])
  assert.deepEqual(plan.notChanged, ["ghost.txt"])
  assert.deepEqual(plan.unattributed, ["stray.txt"])
  assert.deepEqual(plan.rejected.sort(), ["../outside", ".git/config"].sort())
  assert.deepEqual(plan.claimedOnly, ["b.txt"])
})

test("planCommit: empty expected_files falls back to claimed files", () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  const baseline = snapshot(info)
  fs.writeFileSync(path.join(dir, "b.txt"), "session edit\n")
  const plan = planCommit(info, { sessionId: "ses_X", rootId: "ses_X", baseline, files: { "b.txt": 1 } }, [])
  assert.deepEqual(plan.commit, ["b.txt"])
  assert.deepEqual(plan.claimedOnly, [])
  assert.deepEqual(plan.unattributed, [])
})

test("executeCommit commits only the plan and leaves other staged content staged", async () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  const baseline = snapshot(info)
  fs.writeFileSync(path.join(dir, "b.txt"), "session\n")
  fs.writeFileSync(path.join(dir, "new.ts"), "export {}\n")
  fs.writeFileSync(path.join(dir, "a.txt"), "user staged change\n")
  sh(dir, "add", "a.txt") // someone else's staged work
  const plan = planCommit(info, { sessionId: "s", rootId: "s", baseline, files: {} }, ["b.txt", "new.ts"])
  const res = await executeCommit(info, plan, "feat(x): thing", ["Pipeline-Checkpoint: true"])
  assert.deepEqual(res.committed, ["b.txt", "new.ts"])
  assert.deepEqual(res.unexpected, [])
  assert.match(sh(dir, "log", "-1", "--format=%B"), /Pipeline-Checkpoint: true/)
  assert.equal(sh(dir, "diff", "--cached", "--name-only"), "a.txt")
  assert.equal(sh(dir, "branch", "--list").split("\n").length, 1)
  await assert.rejects(() => executeCommit(info, { commit: [] }, "x"), /nothing to commit/)
})

test("executeCommit handles deletions and renames", async () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  const baseline = snapshot(info)
  sh(dir, "mv", "a.txt", "a2.txt")
  fs.rmSync(path.join(dir, "b.txt"))
  const plan = planCommit(info, { sessionId: "s", rootId: "s", baseline, files: {} }, ["a2.txt", "b.txt"])
  assert.deepEqual(plan.commit, ["a.txt", "a2.txt", "b.txt"])
  const res = await executeCommit(info, plan, "chore: rename and delete")
  assert.deepEqual(res.committed, ["a.txt", "a2.txt", "b.txt"])
  assert.equal(sh(dir, "status", "--porcelain"), "")
})

test("toRel rejects paths outside the repository", () => {
  const dir = mkRepo()
  const info = repoInfo(dir)
  assert.equal(toRel(info, "src/a.ts"), "src/a.ts")
  assert.equal(toRel(info, path.join(dir, "src", "a.ts")), "src/a.ts")
  assert.equal(toRel(info, "../x"), null)
  assert.equal(toRel(info, "/etc/hosts"), null)
})

// ------------------------------------------------------- activity log

test("activity log preserves concurrent appends beyond the old cap and summarizes legacy truncation", async () => {
  const info = repoInfo(mkRepo())
  const { appendActivity, readActivity, summarizeActivity, activityLogPath } = core
  assert.equal(appendActivity(info, "ses_r", { type: "truncated", dropped: 2029 }), true)
  const script = `
    import { appendActivity } from ${JSON.stringify(new URL("./_pipeline_core.js", import.meta.url).href)}
    const [info, writer] = process.argv.slice(1)
    for (let i = 0; i < 500; i++) {
      if (!appendActivity(JSON.parse(info), "ses_r", {
        type: "guard_block", command: writer + ":" + i + ":" + "x".repeat(300),
        agent: "pipeline-executor", sessionId: writer,
      })) process.exit(1)
    }
  `
  const run = promisify(execFile)
  await Promise.all([0, 1, 2, 3].map((writer) => run(process.execPath, [
    "--input-type=module", "-e", script, JSON.stringify(info), String(writer),
  ])))
  const file = activityLogPath(info, "ses_r")
  assert.ok(fs.statSync(file).size > 512 * 1024)
  const events = fs.readFileSync(file, "utf8").trimEnd().split("\n").map(JSON.parse)
  assert.equal(events.length, 2001)
  assert.equal(new Set(events.slice(1).map((e) => e.command)).size, 2000)
  const report = await summarizeActivity(readActivity(info, "ses_r"))
  assert.equal(report.dropped_old_events, 2029)
  assert.equal(report.events, events.length)
  assert.equal(report.guard_blocks_total, 2000)
  assert.deepEqual(report.guard_blocks.map((event) => event.command), events.slice(-30).map((event) => event.command))
  assert.equal(appendActivity(null, "ses_r", {}), false)
  assert.equal(appendActivity(info, "../escape", {}), false)
})

test("activity text redaction and permission denial detection", () => {
  const { isDenialText, clipText } = core
  assert.equal(isDenialText("The user rejected permission to use this specific tool call."), true)
  assert.equal(isDenialText("The user has specified a rule which prevents you from using this specific tool call."), true)
  assert.equal(isDenialText("File not found"), false)
  assert.equal(clipText("password=hunter22 " + "y".repeat(500)).startsWith("password=[REDACTED]"), true)
  assert.ok(clipText("z".repeat(500)).length <= 303)
})

test("removeStaleSessions also removes the activity logs of stale roots and old orphan logs", () => {
  const info = repoInfo(mkRepo())
  const { appendActivity, activityLogPath, removeStaleSessions } = core
  const old = Date.now() - 30 * 24 * 3600 * 1000
  writeSession(info, { sessionId: "ses_stale", rootId: "ses_stale", pid: 999999, updatedAt: old })
  writeSession(info, { sessionId: "ses_live", rootId: "ses_live", pid: process.pid, updatedAt: Date.now() })
  for (const id of ["ses_stale", "ses_live", "ses_orphan_old", "ses_orphan_new"]) appendActivity(info, id, { type: "tool" })
  fs.utimesSync(activityLogPath(info, "ses_orphan_old"), old / 1000, old / 1000)
  removeStaleSessions(info)
  assert.equal(readSession(info, "ses_stale"), null)
  assert.equal(fs.existsSync(activityLogPath(info, "ses_stale")), false)
  assert.equal(fs.existsSync(activityLogPath(info, "ses_live")), true)
  assert.equal(fs.existsSync(activityLogPath(info, "ses_orphan_old")), false)
  assert.equal(fs.existsSync(activityLogPath(info, "ses_orphan_new")), true)
})

test("removeStaleSessions immediately removes inactive child records with missing roots", () => {
  const info = repoInfo(mkRepo())
  const now = Date.now()
  writeSession(info, { sessionId: "ses_orphan_child", rootId: "ses_missing", pid: process.pid, busy: false, updatedAt: now, files: {} })
  writeSession(info, { sessionId: "ses_live_orphan_child", rootId: "ses_missing", pid: process.pid, busy: true, updatedAt: now, files: {} })

  core.removeStaleSessions(info)
  assert.equal(readSession(info, "ses_orphan_child"), null)
  assert.equal(readSession(info, "ses_live_orphan_child").busy, true)
})
