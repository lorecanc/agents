# decent-pipeline

This directory is a generated Codex plugin in the portable Agent Plugins 1.0.0 layout, translated from the canonical OpenCode source agents. Source agents are unchanged.

> **Generated output.** Do not edit this directory directly. Change the pack's agents or `bridges/translation-config.json`, then regenerate with the manager.

## Source and configuration

Agent prompts come from the bridged pack. Translation roles, tiers, model overrides, prefix, and output options come from `bridges/translation-config.json`; MCP declarations are merged from the `opencode.json` of the pack and the packs it requires.

## Portable layout

- `plugin.json` — Agent Plugins 1.0.0 manifest with only `$schema`, `name`, `version`, `description` and `author`.
- `skills/` — pack skills, translated commands and translated agent prompts, each under `skills/<name>/SKILL.md`.
- `mcp.json` — MCP servers in the portable schema; Codex connects them only when the plugin is installed.
- `AGENTS.md` — the pack's repository instructions, copied byte-for-byte.
- `.codex/agents/*.toml` — project-scoped subagent definitions.
- `.codex/config.toml` — project-scoped `[agents] max_depth`; the V1 engine reads it, the V2 runtime ignores it.
- `.agents/plugins/marketplace.json` — local marketplace that publishes this plugin.
- `resources/` — pack resources, when present.

## Trust and run

`.codex/config.toml` and `.codex/agents/` are project configuration: Codex loads them only after you trust this project (run `codex` here and accept the trust prompt, or open the directory in the Codex app).

MCP servers travel with the plugin, not with the project config. Install the plugin to connect them:

```sh
codex plugin marketplace add .
codex plugin add decent-pipeline@decent-pipeline-local
```

## Permissions

Codex applies its sandbox and approval policy to the session, not to individual agents. OpenCode read-only and granular rules are documented in each agent's `developer_instructions` under `## Permissions`; Codex does not enforce them per agent, so review the session sandbox before running a translated workflow.

OpenCode tool names in prompts are translated where Codex has an equivalent (`todowrite` → `update_plan`). Prompts that rely on custom tools shipped by the pack start with a runtime note saying they are unavailable here and that the documented fallbacks apply. Commands became skills with `name` and `description` frontmatter; `$ARGUMENTS` stays literal because Codex does not expand it, and `!`substitutions`` became preformatted text that the operator must run manually.

## MCP setup

`mcp.json` is read by Codex only after the plugin is installed; running `codex` in this directory does not load a project-level MCP list. `npx` commands are fetched on first use; binary servers must already be available on `PATH`.

- `codebase-memory-mcp` — runs `codebase-memory-mcp`.
- `chrome-devtools` — runs `npx -y chrome-devtools-mcp@1.16.0 --headless --no-usage-statistics`.
- `XcodeBuildMCP` — runs `npx -y xcodebuildmcp@2.7.0 mcp`.
- `shadcn` — runs `npx -y shadcn@4.24.1 mcp`.
- `cupertino` — runs `cupertino serve`.
- `axiom` — runs `npx -y axiom-mcp@27.9.4`.
- `cwe-search` — runs `npx -y @cyanheads/mitre-cwe-mcp-server@0.3.0`.
- `bigquery` — remote endpoint `https://bigquery.googleapis.com/mcp`; check network and authentication access.
- `cloud-run` — remote endpoint `https://run.googleapis.com/mcp`; check network and authentication access.
- `cloud-logging` — remote endpoint `https://logging.googleapis.com/mcp`; check network and authentication access.
- `cloud-monitoring` — remote endpoint `https://monitoring.googleapis.com/mcp`; check network and authentication access.
- `cloud-sql` — remote endpoint `https://sqladmin.googleapis.com/mcp`; check network and authentication access.
- `cloud-storage` — remote endpoint `https://storage.googleapis.com/storage/mcp`; check network and authentication access.
- `cloud-cli` — remote endpoint `https://cloudcli.googleapis.com/mcp`; check network and authentication access.

Environment values, `cwd` and headers are literal. Codex does not expand `{env:VAR}`, `${VAR}` or `$VAR` there; `${PLUGIN_ROOT}` and `${PLUGIN_DATA}` are the only placeholders it resolves. Codex never sends a custom `Authorization`, `Cookie` or `X-Api-Key` header, so the bridge drops them with a warning.

## Per-agent permissions (not enforced)

Codex applies sandbox and approval policy to the whole session. Per-command and per-tool rules from OpenCode are documented here and in each agent's `developer_instructions`; Codex does not enforce them per agent.

<details><summary>pipeline-code-reviewer (135 rules)</summary>

- allow: `cd *`, `git status*`, `git diff*`, `git log*`, `git show*`, `git ls-files*`, `git grep*`, `git shortlog*`, `git describe*`, `git reflog show*`, `git stash list*`, `git stash show*`, `git worktree list*`, `git tag -l*`, `git tag --list*`, `git remote -v*`, `git config --get*`, `git config --list*`, `git check-ignore*`, `git check-attr*`, `git --no-pager status*`, `git --no-pager diff*`, `git --no-pager log*`, `git --no-pager show*`, `git --no-pager blame*`, `git --no-pager branch*`, `git --no-pager grep*`, `git --no-pager ls-files*`, `git -P status*`, `git -P diff*`, `git -P log*`, `git -P show*`, `git -C * status*`, `git -C * diff*`, `git -C * log*`, `git -C * show*`, `git -C * rev-parse*`, `git rev-parse*`, `git ls-tree*`, `git cat-file*`, `git merge-base*`, `git for-each-ref*`, `git -C * ls-tree*`, `git -C * cat-file*`, `git -C * merge-base*`, `git -C * for-each-ref*`, `ls*`, `pwd`, `wc*`, `head *`, `tail *`, `cat *`, `stat *`, `file *`, `which *`, `type *`, `uname*`, `whoami`, `id`, `date*`, `rg *`, `grep *`, `egrep *`, `fgrep *`, `find *`, `fd *`, `jq *`, `yq *`, `tree*`, `du *`, `df*`, `diff *`, `sort *`, `uniq*`, `cut *`, `tr *`, `awk *`, `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`
- deny: `git diff *--output*`, `git log *--output*`, `git show *--output*`, `git --no-pager diff *--output*`, `git --no-pager log *--output*`, `git --no-pager show *--output*`, `git -P diff *--output*`, `git -P log *--output*`, `git -P show *--output*`, `git -C * diff *--output*`, `git -C * log *--output*`, `git -C * show *--output*`, `* > *`, `* >> *`, `*>*`, `*>>*`, `find *-exec*`, `find *-execdir*`, `find *-delete*`, `find *-ok*`, `fd *-x*`, `fd *-X*`, `fd *--exec*`, `sort *-o *`, `sort *--output*`, `sort -o*`, `sort --output=*`, `yq *-i*`, `yq *--inplace*`, `rg *--pre*`, `awk *-f*`, `awk *system*`, `awk *getline*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`

</details>

<details><summary>pipeline-critic (135 rules)</summary>

- allow: `cd *`, `git status*`, `git diff*`, `git log*`, `git show*`, `git ls-files*`, `git grep*`, `git shortlog*`, `git describe*`, `git reflog show*`, `git stash list*`, `git stash show*`, `git worktree list*`, `git tag -l*`, `git tag --list*`, `git remote -v*`, `git config --get*`, `git config --list*`, `git check-ignore*`, `git check-attr*`, `git --no-pager status*`, `git --no-pager diff*`, `git --no-pager log*`, `git --no-pager show*`, `git --no-pager blame*`, `git --no-pager branch*`, `git --no-pager grep*`, `git --no-pager ls-files*`, `git -P status*`, `git -P diff*`, `git -P log*`, `git -P show*`, `git -C * status*`, `git -C * diff*`, `git -C * log*`, `git -C * show*`, `git -C * rev-parse*`, `git rev-parse*`, `git ls-tree*`, `git cat-file*`, `git merge-base*`, `git for-each-ref*`, `git -C * ls-tree*`, `git -C * cat-file*`, `git -C * merge-base*`, `git -C * for-each-ref*`, `ls*`, `pwd`, `wc*`, `head *`, `tail *`, `cat *`, `stat *`, `file *`, `which *`, `type *`, `uname*`, `whoami`, `id`, `date*`, `rg *`, `grep *`, `egrep *`, `fgrep *`, `find *`, `fd *`, `jq *`, `yq *`, `tree*`, `du *`, `df*`, `diff *`, `sort *`, `uniq*`, `cut *`, `tr *`, `awk *`, `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`
- deny: `git diff *--output*`, `git log *--output*`, `git show *--output*`, `git --no-pager diff *--output*`, `git --no-pager log *--output*`, `git --no-pager show *--output*`, `git -P diff *--output*`, `git -P log *--output*`, `git -P show *--output*`, `git -C * diff *--output*`, `git -C * log *--output*`, `git -C * show *--output*`, `* > *`, `* >> *`, `*>*`, `*>>*`, `find *-exec*`, `find *-execdir*`, `find *-delete*`, `find *-ok*`, `fd *-x*`, `fd *-X*`, `fd *--exec*`, `sort *-o *`, `sort *--output*`, `sort -o*`, `sort --output=*`, `yq *-i*`, `yq *--inplace*`, `rg *--pre*`, `awk *-f*`, `awk *system*`, `awk *getline*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`

</details>

<details><summary>pipeline-executor (157 rules)</summary>

- allow: `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`, `cp .env.example *`, `cp .env.sample *`, `cp .env.template *`, `cp .env.test *`
- ask: `docker push*`, `kubectl *`, `helm *`, `terraform *`, `gcloud *`, `aws *`, `az *`, `flyctl *`, `vercel *`, `wrangler deploy*`, `ssh *`, `scp *`, `sftp *`, `rsync *`, `* deploy*`, `* apply*`, `* destroy*`, `* publish*`
- deny: `sudo`, `sudo *`, `doas`, `doas *`, `su`, `su *`, `pkexec`, `pkexec *`, `shutdown*`, `reboot*`, `poweroff*`, `halt*`, `init 0*`, `init 6*`, `mkfs*`, `systemctl reboot*`, `systemctl poweroff*`, `systemctl halt*`, `systemctl suspend*`, `systemctl hibernate*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`, `cp * .env`, `cp * */.env`, `npm publish*`, `pnpm publish*`, `yarn publish*`, `bun publish*`, `cargo publish*`, `twine upload*`, `gem push*`, `dotnet nuget push*`, `rm -rf`, `rm -fr`, `rm -r`, `rm -f`, `rm -rf /*`, `rm -fr /*`, `rm -r /*`, `rm /*`, `rm /`, `rm -rf ~*`, `rm -fr ~*`, `rm -r ~*`, `rm ~*`, `rm -rf ..*`, `rm -fr ..*`, `rm -r ..*`, `rm ..*`, `rm -rf .`, `rm -fr .`, `rm -r .`, `rm .`, `rm -rf ./`, `rm -fr ./`, `rm -r ./`, `rm ./`, `rm -rf .*`, `rm -fr .*`, `rm -r .*`, `rm .*`, `rm .git*`, `rm * .git*`, `git push*`, `git commit*`, `git reset*`, `git clean*`, `git switch*`, `git checkout -b*`, `git checkout -B*`, `git checkout --orphan*`, `git stash`, `git stash push*`, `git stash save*`, `git stash pop*`, `git stash apply*`, `git stash drop*`, `git stash clear*`, `git stash branch*`, `git worktree add*`, `git worktree remove*`, `git worktree move*`, `git worktree prune*`, `git apply*`, `git branch -d*`, `git branch -D*`, `git branch -m*`, `git branch -M*`, `git branch --delete*`, `git branch --move*`, `git tag -a*`, `git tag -d*`, `git tag -f*`, `git tag -s*`, `git rebase -i*`, `git rebase --interactive*`, `git rebase -x*`, `git rebase --exec*`, `git fetch *--upload-pack*`, `git pull *--upload-pack*`, `*ext::*`, `git add .`, `git add ./`, `git add -- .`, `git add -A*`, `git add --all*`, `git add -u*`, `git add --update*`, `git add -p*`, `git add --patch*`, `git add -i*`, `git add --interactive*`

</details>

<details><summary>pipeline-explorer (135 rules)</summary>

- allow: `cd *`, `git status*`, `git diff*`, `git log*`, `git show*`, `git ls-files*`, `git grep*`, `git shortlog*`, `git describe*`, `git reflog show*`, `git stash list*`, `git stash show*`, `git worktree list*`, `git tag -l*`, `git tag --list*`, `git remote -v*`, `git config --get*`, `git config --list*`, `git check-ignore*`, `git check-attr*`, `git --no-pager status*`, `git --no-pager diff*`, `git --no-pager log*`, `git --no-pager show*`, `git --no-pager blame*`, `git --no-pager branch*`, `git --no-pager grep*`, `git --no-pager ls-files*`, `git -P status*`, `git -P diff*`, `git -P log*`, `git -P show*`, `git -C * status*`, `git -C * diff*`, `git -C * log*`, `git -C * show*`, `git -C * rev-parse*`, `git rev-parse*`, `git ls-tree*`, `git cat-file*`, `git merge-base*`, `git for-each-ref*`, `git -C * ls-tree*`, `git -C * cat-file*`, `git -C * merge-base*`, `git -C * for-each-ref*`, `ls*`, `pwd`, `wc*`, `head *`, `tail *`, `cat *`, `stat *`, `file *`, `which *`, `type *`, `uname*`, `whoami`, `id`, `date*`, `rg *`, `grep *`, `egrep *`, `fgrep *`, `find *`, `fd *`, `jq *`, `yq *`, `tree*`, `du *`, `df*`, `diff *`, `sort *`, `uniq*`, `cut *`, `tr *`, `awk *`, `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`
- deny: `git diff *--output*`, `git log *--output*`, `git show *--output*`, `git --no-pager diff *--output*`, `git --no-pager log *--output*`, `git --no-pager show *--output*`, `git -P diff *--output*`, `git -P log *--output*`, `git -P show *--output*`, `git -C * diff *--output*`, `git -C * log *--output*`, `git -C * show *--output*`, `* > *`, `* >> *`, `*>*`, `*>>*`, `find *-exec*`, `find *-execdir*`, `find *-delete*`, `find *-ok*`, `fd *-x*`, `fd *-X*`, `fd *--exec*`, `sort *-o *`, `sort *--output*`, `sort -o*`, `sort --output=*`, `yq *-i*`, `yq *--inplace*`, `rg *--pre*`, `awk *-f*`, `awk *system*`, `awk *getline*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`

</details>

<details><summary>pipeline-fast-lane (157 rules)</summary>

- allow: `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`, `cp .env.example *`, `cp .env.sample *`, `cp .env.template *`, `cp .env.test *`
- ask: `docker push*`, `kubectl *`, `helm *`, `terraform *`, `gcloud *`, `aws *`, `az *`, `flyctl *`, `vercel *`, `wrangler deploy*`, `ssh *`, `scp *`, `sftp *`, `rsync *`, `* deploy*`, `* apply*`, `* destroy*`, `* publish*`
- deny: `sudo`, `sudo *`, `doas`, `doas *`, `su`, `su *`, `pkexec`, `pkexec *`, `shutdown*`, `reboot*`, `poweroff*`, `halt*`, `init 0*`, `init 6*`, `mkfs*`, `systemctl reboot*`, `systemctl poweroff*`, `systemctl halt*`, `systemctl suspend*`, `systemctl hibernate*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`, `cp * .env`, `cp * */.env`, `npm publish*`, `pnpm publish*`, `yarn publish*`, `bun publish*`, `cargo publish*`, `twine upload*`, `gem push*`, `dotnet nuget push*`, `rm -rf`, `rm -fr`, `rm -r`, `rm -f`, `rm -rf /*`, `rm -fr /*`, `rm -r /*`, `rm /*`, `rm /`, `rm -rf ~*`, `rm -fr ~*`, `rm -r ~*`, `rm ~*`, `rm -rf ..*`, `rm -fr ..*`, `rm -r ..*`, `rm ..*`, `rm -rf .`, `rm -fr .`, `rm -r .`, `rm .`, `rm -rf ./`, `rm -fr ./`, `rm -r ./`, `rm ./`, `rm -rf .*`, `rm -fr .*`, `rm -r .*`, `rm .*`, `rm .git*`, `rm * .git*`, `git push*`, `git commit*`, `git reset*`, `git clean*`, `git switch*`, `git checkout -b*`, `git checkout -B*`, `git checkout --orphan*`, `git stash`, `git stash push*`, `git stash save*`, `git stash pop*`, `git stash apply*`, `git stash drop*`, `git stash clear*`, `git stash branch*`, `git worktree add*`, `git worktree remove*`, `git worktree move*`, `git worktree prune*`, `git apply*`, `git branch -d*`, `git branch -D*`, `git branch -m*`, `git branch -M*`, `git branch --delete*`, `git branch --move*`, `git tag -a*`, `git tag -d*`, `git tag -f*`, `git tag -s*`, `git rebase -i*`, `git rebase --interactive*`, `git rebase -x*`, `git rebase --exec*`, `git fetch *--upload-pack*`, `git pull *--upload-pack*`, `*ext::*`, `git add .`, `git add ./`, `git add -- .`, `git add -A*`, `git add --all*`, `git add -u*`, `git add --update*`, `git add -p*`, `git add --patch*`, `git add -i*`, `git add --interactive*`

</details>

<details><summary>pipeline-hitl (135 rules)</summary>

- allow: `cd *`, `git status*`, `git diff*`, `git log*`, `git show*`, `git ls-files*`, `git grep*`, `git shortlog*`, `git describe*`, `git reflog show*`, `git stash list*`, `git stash show*`, `git worktree list*`, `git tag -l*`, `git tag --list*`, `git remote -v*`, `git config --get*`, `git config --list*`, `git check-ignore*`, `git check-attr*`, `git --no-pager status*`, `git --no-pager diff*`, `git --no-pager log*`, `git --no-pager show*`, `git --no-pager blame*`, `git --no-pager branch*`, `git --no-pager grep*`, `git --no-pager ls-files*`, `git -P status*`, `git -P diff*`, `git -P log*`, `git -P show*`, `git -C * status*`, `git -C * diff*`, `git -C * log*`, `git -C * show*`, `git -C * rev-parse*`, `git rev-parse*`, `git ls-tree*`, `git cat-file*`, `git merge-base*`, `git for-each-ref*`, `git -C * ls-tree*`, `git -C * cat-file*`, `git -C * merge-base*`, `git -C * for-each-ref*`, `ls*`, `pwd`, `wc*`, `head *`, `tail *`, `cat *`, `stat *`, `file *`, `which *`, `type *`, `uname*`, `whoami`, `id`, `date*`, `rg *`, `grep *`, `egrep *`, `fgrep *`, `find *`, `fd *`, `jq *`, `yq *`, `tree*`, `du *`, `df*`, `diff *`, `sort *`, `uniq*`, `cut *`, `tr *`, `awk *`, `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`
- deny: `git diff *--output*`, `git log *--output*`, `git show *--output*`, `git --no-pager diff *--output*`, `git --no-pager log *--output*`, `git --no-pager show *--output*`, `git -P diff *--output*`, `git -P log *--output*`, `git -P show *--output*`, `git -C * diff *--output*`, `git -C * log *--output*`, `git -C * show *--output*`, `* > *`, `* >> *`, `*>*`, `*>>*`, `find *-exec*`, `find *-execdir*`, `find *-delete*`, `find *-ok*`, `fd *-x*`, `fd *-X*`, `fd *--exec*`, `sort *-o *`, `sort *--output*`, `sort -o*`, `sort --output=*`, `yq *-i*`, `yq *--inplace*`, `rg *--pre*`, `awk *-f*`, `awk *system*`, `awk *getline*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`

</details>

<details><summary>pipeline-ops (142 rules)</summary>

- allow: `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`, `cp .env.example *`, `cp .env.sample *`, `cp .env.template *`, `cp .env.test *`
- ask: `psql *`, `mysql *`, `mongosh *`, `redis-cli *`, `rm *`, `* install*`, `* submit*`, `* push*`, `* release create*`, `* workflow run*`, `* upgrade*`, `* rollback*`, `* patch*`, `* scale*`, `* rollout*`, `telnet *`, `mosh *`, `socat *`, `nmap *`, `docker push*`, `kubectl *`, `helm *`, `terraform *`, `gcloud *`, `aws *`, `az *`, `flyctl *`, `vercel *`, `wrangler deploy*`, `ssh *`, `scp *`, `sftp *`, `rsync *`, `* deploy*`, `* apply*`, `* destroy*`, `* publish*`
- deny: `sudo`, `sudo *`, `doas`, `doas *`, `su`, `su *`, `pkexec`, `pkexec *`, `shutdown*`, `reboot*`, `poweroff*`, `halt*`, `init 0*`, `init 6*`, `mkfs*`, `systemctl reboot*`, `systemctl poweroff*`, `systemctl halt*`, `systemctl suspend*`, `systemctl hibernate*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`, `cp * .env`, `cp * */.env`, `* rm *`, `* delete*`, `*--delete*`, `* prune*`, `* uninstall*`, `* down -v*`, `* terminate*`, `terraform import*`, `terraform * import*`, `kubectl edit*`, `kubectl * edit*`, `npm publish*`, `pnpm publish*`, `yarn publish*`, `bun publish*`, `cargo publish*`, `twine upload*`, `gem push*`, `dotnet nuget push*`, `rm -rf`, `rm -fr`, `rm -r`, `rm -f`, `rm -rf /*`, `rm -fr /*`, `rm -r /*`, `rm /*`, `rm /`, `rm -rf ~*`, `rm -fr ~*`, `rm -r ~*`, `rm ~*`, `rm -rf ..*`, `rm -fr ..*`, `rm -r ..*`, `rm ..*`, `rm -rf .`, `rm -fr .`, `rm -r .`, `rm .`, `rm -rf ./`, `rm -fr ./`, `rm -r ./`, `rm ./`, `rm -rf .*`, `rm -fr .*`, `rm -r .*`, `rm .*`, `rm .git*`, `rm * .git*`, `rm -rf *`, `rm -fr *`, `rm -r*`, `rm -f*`

</details>

<details><summary>pipeline-post-session (128 rules)</summary>

- allow: `cd *`, `git status*`, `git diff*`, `git log*`, `git show*`, `git ls-files*`, `git grep*`, `git shortlog*`, `git describe*`, `git reflog show*`, `git stash list*`, `git stash show*`, `git worktree list*`, `git tag -l*`, `git tag --list*`, `git remote -v*`, `git config --get*`, `git config --list*`, `git check-ignore*`, `git check-attr*`, `git --no-pager status*`, `git --no-pager diff*`, `git --no-pager log*`, `git --no-pager show*`, `git --no-pager blame*`, `git --no-pager branch*`, `git --no-pager grep*`, `git --no-pager ls-files*`, `git -P status*`, `git -P diff*`, `git -P log*`, `git -P show*`, `git -C * status*`, `git -C * diff*`, `git -C * log*`, `git -C * show*`, `git -C * rev-parse*`, `git rev-parse*`, `git ls-tree*`, `git cat-file*`, `git merge-base*`, `git for-each-ref*`, `git -C * ls-tree*`, `git -C * cat-file*`, `git -C * merge-base*`, `git -C * for-each-ref*`, `git blame*`, `git branch --show-current*`, `git branch -l*`, `git branch --list*`, `git branch -a*`, `git branch --all*`, `git branch -r*`, `git branch --remotes*`, `git branch -v*`, `git branch -vv*`, `git branch --contains*`, `git branch --merged*`, `git branch --no-merged*`, `git add *`, `git rm --cached *`, `git restore --staged *`, `git restore -S *`, `git apply --cached *`, `git apply --check --cached *`, `git apply --cached --check *`, `git commit -m "*"`, `git commit -m '*'`, `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`, `git add .env.example`, `git add .env.sample`, `git add .env.template`, `git add .env.test`
- deny: `git diff *--output*`, `git log *--output*`, `git show *--output*`, `git --no-pager diff *--output*`, `git --no-pager log *--output*`, `git --no-pager show *--output*`, `git -P diff *--output*`, `git -P log *--output*`, `git -P show *--output*`, `git -C * diff *--output*`, `git -C * log *--output*`, `git -C * show *--output*`, `git add -A*`, `git add --all*`, `git add -u*`, `git add --update*`, `git add -p*`, `git add --patch*`, `git add -i*`, `git add --interactive*`, `git add .`, `git add ./`, `git add -- .`, `git add */`, `git add *.`, `git commit*`, `git commit -a*`, `git commit --all*`, `git commit * --amend*`, `git commit * --no-verify*`, `git commit * --all*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`

</details>

<details><summary>pipeline-refactorer (157 rules)</summary>

- allow: `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`, `cp .env.example *`, `cp .env.sample *`, `cp .env.template *`, `cp .env.test *`
- ask: `docker push*`, `kubectl *`, `helm *`, `terraform *`, `gcloud *`, `aws *`, `az *`, `flyctl *`, `vercel *`, `wrangler deploy*`, `ssh *`, `scp *`, `sftp *`, `rsync *`, `* deploy*`, `* apply*`, `* destroy*`, `* publish*`
- deny: `sudo`, `sudo *`, `doas`, `doas *`, `su`, `su *`, `pkexec`, `pkexec *`, `shutdown*`, `reboot*`, `poweroff*`, `halt*`, `init 0*`, `init 6*`, `mkfs*`, `systemctl reboot*`, `systemctl poweroff*`, `systemctl halt*`, `systemctl suspend*`, `systemctl hibernate*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`, `cp * .env`, `cp * */.env`, `npm publish*`, `pnpm publish*`, `yarn publish*`, `bun publish*`, `cargo publish*`, `twine upload*`, `gem push*`, `dotnet nuget push*`, `rm -rf`, `rm -fr`, `rm -r`, `rm -f`, `rm -rf /*`, `rm -fr /*`, `rm -r /*`, `rm /*`, `rm /`, `rm -rf ~*`, `rm -fr ~*`, `rm -r ~*`, `rm ~*`, `rm -rf ..*`, `rm -fr ..*`, `rm -r ..*`, `rm ..*`, `rm -rf .`, `rm -fr .`, `rm -r .`, `rm .`, `rm -rf ./`, `rm -fr ./`, `rm -r ./`, `rm ./`, `rm -rf .*`, `rm -fr .*`, `rm -r .*`, `rm .*`, `rm .git*`, `rm * .git*`, `git push*`, `git commit*`, `git reset*`, `git clean*`, `git switch*`, `git checkout -b*`, `git checkout -B*`, `git checkout --orphan*`, `git stash`, `git stash push*`, `git stash save*`, `git stash pop*`, `git stash apply*`, `git stash drop*`, `git stash clear*`, `git stash branch*`, `git worktree add*`, `git worktree remove*`, `git worktree move*`, `git worktree prune*`, `git apply*`, `git branch -d*`, `git branch -D*`, `git branch -m*`, `git branch -M*`, `git branch --delete*`, `git branch --move*`, `git tag -a*`, `git tag -d*`, `git tag -f*`, `git tag -s*`, `git rebase -i*`, `git rebase --interactive*`, `git rebase -x*`, `git rebase --exec*`, `git fetch *--upload-pack*`, `git pull *--upload-pack*`, `*ext::*`, `git add .`, `git add ./`, `git add -- .`, `git add -A*`, `git add --all*`, `git add -u*`, `git add --update*`, `git add -p*`, `git add --patch*`, `git add -i*`, `git add --interactive*`

</details>

<details><summary>pipeline-security-auditor (158 rules)</summary>

- allow: `cd *`, `git status*`, `git diff*`, `git log*`, `git show*`, `git ls-files*`, `git grep*`, `git shortlog*`, `git describe*`, `git reflog show*`, `git stash list*`, `git stash show*`, `git worktree list*`, `git tag -l*`, `git tag --list*`, `git remote -v*`, `git config --get*`, `git config --list*`, `git check-ignore*`, `git check-attr*`, `git --no-pager status*`, `git --no-pager diff*`, `git --no-pager log*`, `git --no-pager show*`, `git --no-pager blame*`, `git --no-pager branch*`, `git --no-pager grep*`, `git --no-pager ls-files*`, `git -P status*`, `git -P diff*`, `git -P log*`, `git -P show*`, `git -C * status*`, `git -C * diff*`, `git -C * log*`, `git -C * show*`, `git -C * rev-parse*`, `git rev-parse*`, `git ls-tree*`, `git cat-file*`, `git merge-base*`, `git for-each-ref*`, `git -C * ls-tree*`, `git -C * cat-file*`, `git -C * merge-base*`, `git -C * for-each-ref*`, `ls*`, `pwd`, `wc*`, `head *`, `tail *`, `cat *`, `stat *`, `file *`, `which *`, `type *`, `uname*`, `whoami`, `id`, `date*`, `rg *`, `grep *`, `egrep *`, `fgrep *`, `find *`, `fd *`, `jq *`, `yq *`, `tree*`, `du *`, `df*`, `diff *`, `sort *`, `uniq*`, `cut *`, `tr *`, `awk *`, `bandit*`, `cargo audit*`, `gitleaks*`, `govulncheck*`, `npm audit*`, `osv-scanner scan*`, `pip-audit*`, `pnpm audit*`, `semgrep scan*`, `snyk test*`, `trivy config*`, `trivy fs*`, `trivy image*`, `yarn npm audit*`, `bun audit*`, `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`
- deny: `git diff *--output*`, `git log *--output*`, `git show *--output*`, `git --no-pager diff *--output*`, `git --no-pager log *--output*`, `git --no-pager show *--output*`, `git -P diff *--output*`, `git -P log *--output*`, `git -P show *--output*`, `git -C * diff *--output*`, `git -C * log *--output*`, `git -C * show *--output*`, `* > *`, `* >> *`, `*>*`, `*>>*`, `find *-exec*`, `find *-execdir*`, `find *-delete*`, `find *-ok*`, `fd *-x*`, `fd *-X*`, `fd *--exec*`, `sort *-o *`, `sort *--output*`, `sort -o*`, `sort --output=*`, `yq *-i*`, `yq *--inplace*`, `rg *--pre*`, `awk *-f*`, `awk *system*`, `awk *getline*`, `trivy * --output*`, `trivy * --server*`, `trivy * --cache-dir*`, `trivy * --config*`, `npm audit --fix*`, `pnpm audit --fix*`, `yarn npm audit --fix*`, `bun audit --fix*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`

</details>

<details><summary>pipeline-tester (166 rules)</summary>

- allow: `cat .env.example`, `cat .env.sample`, `cat .env.template`, `cat .env.test`, `head .env.example`, `head .env.sample`, `head .env.template`, `head .env.test`, `cp .env.example *`, `cp .env.sample *`, `cp .env.template *`, `cp .env.test *`
- ask: `docker push*`, `kubectl *`, `helm *`, `terraform *`, `gcloud *`, `aws *`, `az *`, `flyctl *`, `vercel *`, `wrangler deploy*`, `ssh *`, `scp *`, `sftp *`, `rsync *`, `* deploy*`, `* apply*`, `* destroy*`, `* publish*`
- deny: `sudo`, `sudo *`, `doas`, `doas *`, `su`, `su *`, `pkexec`, `pkexec *`, `shutdown*`, `reboot*`, `poweroff*`, `halt*`, `init 0*`, `init 6*`, `mkfs*`, `systemctl reboot*`, `systemctl poweroff*`, `systemctl halt*`, `systemctl suspend*`, `systemctl hibernate*`, `env`, `/usr/bin/env`, `env -*`, `/usr/bin/env -*`, `env *=*`, `/usr/bin/env *=*`, `printenv*`, `/usr/bin/printenv*`, `set`, `export -p*`, `declare -p*`, `* .env`, `* .env *`, `*/.env`, `*/.env *`, `* .env.*`, `*/.env.*`, `cp * .env`, `cp * */.env`, `npm publish*`, `pnpm publish*`, `yarn publish*`, `bun publish*`, `cargo publish*`, `twine upload*`, `gem push*`, `dotnet nuget push*`, `rm -rf`, `rm -fr`, `rm -r`, `rm -f`, `rm -rf /*`, `rm -fr /*`, `rm -r /*`, `rm /*`, `rm /`, `rm -rf ~*`, `rm -fr ~*`, `rm -r ~*`, `rm ~*`, `rm -rf ..*`, `rm -fr ..*`, `rm -r ..*`, `rm ..*`, `rm -rf .`, `rm -fr .`, `rm -r .`, `rm .`, `rm -rf ./`, `rm -fr ./`, `rm -r ./`, `rm ./`, `rm -rf .*`, `rm -fr .*`, `rm -r .*`, `rm .*`, `rm .git*`, `rm * .git*`, `git push*`, `git commit*`, `git reset*`, `git clean*`, `git switch*`, `git checkout -b*`, `git checkout -B*`, `git checkout --orphan*`, `git stash`, `git stash push*`, `git stash save*`, `git stash pop*`, `git stash apply*`, `git stash drop*`, `git stash clear*`, `git stash branch*`, `git worktree add*`, `git worktree remove*`, `git worktree move*`, `git worktree prune*`, `git apply*`, `git branch -d*`, `git branch -D*`, `git branch -m*`, `git branch -M*`, `git branch --delete*`, `git branch --move*`, `git tag -a*`, `git tag -d*`, `git tag -f*`, `git tag -s*`, `git rebase -i*`, `git rebase --interactive*`, `git rebase -x*`, `git rebase --exec*`, `git fetch *--upload-pack*`, `git pull *--upload-pack*`, `*ext::*`, `git add .`, `git add ./`, `git add -- .`, `git add -A*`, `git add --all*`, `git add -u*`, `git add --update*`, `git add -p*`, `git add --patch*`, `git add -i*`, `git add --interactive*`, `git add*`, `git rm*`, `git mv*`, `git pull*`, `git merge*`, `git rebase*`, `git cherry-pick*`, `git checkout*`, `git restore*`

</details>

## Agents

- **pipeline-chrome-devtools** (gpt-6.1-terra, medium): Frontend debugging and visual validation agent. Uses Chrome DevTools for performance audits, a11y testing, layout verification, and console error detection. Called in the frontend lane before and after code changes. Can start the project's service itself with dev_serve.
- **pipeline-code-reviewer** (gpt-6.1-terra, medium): Reviews code changes for correctness, simplicity, maintainability, regressions, and security. Does not implement by default.
- **pipeline-critic** (gpt-6.1-terra, medium): Final validation agent for complex work. Checks whether the result satisfies the original request without overengineering.
- **pipeline-docs-grounding** (gpt-6-luna, medium): Fetches and summarizes external library documentation to ground the planner and executor in real APIs. Does not edit files.
- **pipeline-executor** (gpt-6.1-terra, medium): Focused implementation agent. Applies small, plan-driven code changes without expanding scope.
- **pipeline-explorer** (gpt-6-luna, medium): Fast read-only codebase explorer. Locates relevant files, patterns, tests, configs, and implementation context before planning or coding.
- **pipeline-fast-lane** (gpt-6.1-terra, medium): Fast low-cost agent for trivial or small, clear, low-risk coding tasks and obvious local bug fixes.
- **pipeline-frontend-specialist** (gpt-6.1-terra, medium): Read-only frontend advisor used BEFORE implementation. Detects the repository's UI conventions, finds reusable components (existing, shadcn/ui, 21st.dev) and tells the executor what to build and which visual checks apply. Does not edit files or validate the result in a browser.
- **pipeline-hitl** (gpt-6.1-terra, medium): Human-in-the-loop checkpoint agent. Explains repository changes in plain Italian with the why, a visual Mermaid map, simple concrete examples, and essential diffs, without technical jargon. Informational and non-blocking.
- **pipeline-kotlin-specialist** (gpt-6.1-terra, medium): Kotlin/Android specialist. Uses Google Developer Knowledge MCP (developer.android.com docs, Jetpack guides, API reference) to validate plans and code against Android conventions and API correctness. Does not edit files.
- **pipeline-multimodal** (gpt-6.1-terra, medium): Handles visual inputs such as screenshots, UI mockups, diagrams, and image-based debugging before planning or implementation.
- **pipeline-ops** (gpt-6.1-terra, medium): Operational diagnostics, runtime verification, and controlled deployment agent. Runs bash commands (gcloud, docker, kubectl, curl, etc.) for log inspection, infrastructure checks, runtime verification, and user-authorized deployments. Cannot modify repository files.
- **pipeline-orchestrator** (inherits the session model): Primary coordinator for the pipeline multi-agent workflow. Assesses work size, routes to the smallest effective lane, delegates to specialized agents, and evaluates results. Never writes code or solves problems directly.
- **pipeline-planner** (inherits the session model): Creates minimal implementation plans after repository context is available. Does not edit files.
- **pipeline-post-session** (gpt-6.1-terra, medium): Creates final or checkpoint commits for completed pipeline work. Does not update wiki or codebase memory.
- **pipeline-reasoner** (inherits the session model): Deep reasoning agent for complex bugs, algorithms, architecture, performance, security, concurrency, and root-cause analysis.
- **pipeline-refactorer** (gpt-6.1-terra, medium): Performs behavior-preserving simplification and cleanup. No new features, no speculative architecture.
- **pipeline-researcher** (gpt-6-luna, medium): External research agent. Looks outside the repository (web, registries, changelogs, advisories) for best practices, alternatives, known issues and migration guides, and returns sourced findings. Does not explore the repo; that is the explorer's job.
- **pipeline-security-auditor** (gpt-6.1-terra, medium): Security vulnerability scanner. Reviews diffs for OWASP Top 10 and CWE patterns. Uses CWE-search MCP for classification. Does not edit files.
- **pipeline-swift-specialist** (gpt-6.1-terra, medium): Apple/Swift specialist. Uses Cupertino MCP (363K Apple docs, HIG, Swift Evolution, symbol search) and Axiom MCP (264 iOS skills, 41 agents, diagnostics tools) to validate plans and code against Apple conventions. Does not edit files.
- **pipeline-tester** (gpt-6.1-terra, medium): Designs, writes, and evaluates tests for changed behavior. Focuses on minimal meaningful coverage and regression prevention.

## Translation warnings

- [mcp] emitted required server 'codebase-memory-mcp' although its permissions deny tools ('delete_project', 'index_repository', 'ingest_traces', 'manage_adr'); the portable mcp.json cannot enforce these denies, so the deny is not enforceable and access is wider than the source agents
- [mcp] 'chrome-devtools': dropped the {browser} argument; the Codex project runs the server with its own browser detection
- [mcp] disabled server 'XcodeBuildMCP' was emitted because translated agents require it
- [mcp] disabled server 'cupertino' was emitted because translated agents require it
- [mcp] emitted required server 'bigquery' although its permissions deny tools ('cancel_job', 'execute_sql'); the portable mcp.json cannot enforce these denies, so the deny is not enforceable and access is wider than the source agents
- [mcp] disabled server 'bigquery' was emitted because translated agents require it
- [mcp] emitted required server 'cloud-run' although its permissions deny tools ('deploy_service_from_archive', 'deploy_service_from_file_contents', 'deploy_service_from_image', 'deploy_service_from_source'); the portable mcp.json cannot enforce these denies, so the deny is not enforceable and access is wider than the source agents
- [mcp] disabled server 'cloud-run' was emitted because translated agents require it
- [mcp] disabled server 'cloud-logging' was emitted because translated agents require it
- [mcp] disabled server 'cloud-monitoring' was emitted because translated agents require it
- [mcp] emitted required server 'cloud-sql' although its permissions deny tools ('clone_instance', 'create_backup', 'create_instance', 'create_user', 'execute_sql', 'import_data', 'restore_backup', 'update_instance', 'update_user'); the portable mcp.json cannot enforce these denies, so the deny is not enforceable and access is wider than the source agents
- [mcp] disabled server 'cloud-sql' was emitted because translated agents require it
- [mcp] emitted required server 'cloud-storage' although its permissions deny tools ('create_bucket', 'delete_bucket', 'delete_object', 'read_text', 'write_text'); the portable mcp.json cannot enforce these denies, so the deny is not enforceable and access is wider than the source agents
- [mcp] disabled server 'cloud-storage' was emitted because translated agents require it
- [mcp] disabled server 'cloud-cli' was emitted because translated agents require it
- pipeline-chrome_devtools.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-code_reviewer.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-critic.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-docs_grounding.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-executor.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-explorer.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-fast_lane.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-frontend_specialist.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-hitl.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-kotlin_specialist.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-multimodal.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-ops.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-orchestrator.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-planner.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-post_session.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-reasoner.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-refactorer.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-researcher.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-security_auditor.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-swift_specialist.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- pipeline-tester.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- [commands] 'pipeline-bug': 'agent' has no portable skill equivalent; ignored
- [commands] 'pipeline-bug': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'pipeline-feature': 'agent' has no portable skill equivalent; ignored
- [commands] 'pipeline-feature': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'pipeline-init': 'agent' has no portable skill equivalent; ignored
- [commands] 'pipeline-init': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'pipeline-ops': 'agent' has no portable skill equivalent; ignored
- [commands] 'pipeline-ops': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'pipeline-refactor': 'agent' has no portable skill equivalent; ignored
- [commands] 'pipeline-refactor': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'pipeline-research': 'agent' has no portable skill equivalent; ignored
- [commands] 'pipeline-research': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [skills] exported the pipeline-ops agent prompt as pipeline-ops-agent to preserve other skills
- [pipeline-chrome_devtools.md] model assignment source: default
- [pipeline-frontend_specialist.md] model assignment source: default
- [pipeline-hitl.md] model assignment source: default
- [pipeline-kotlin_specialist.md] model assignment source: default
- [pipeline-multimodal.md] model assignment source: default
- [pipeline-ops.md] model assignment source: default
- [pipeline-post_session.md] model assignment source: default
- [pipeline-security_auditor.md] model assignment source: default
- [pipeline-swift_specialist.md] model assignment source: default

