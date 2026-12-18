import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { mkTmp } from "../dev-tools/_testutil.test.mjs"

import {
  exportDeck, GITIGNORE_ENTRIES, initDeck, normalizeTargets, NPM_SCRIPTS, parseRunnerResult, resolveDeck, runnerArgs,
} from "./_deck_export.js"

function mkRepo(manifest = { name: "pitch", scripts: { dev: "vite" } }) {
  const top = fs.realpathSync.native(mkTmp("deck-tool-"))
  const dir = path.join(top, "deck")
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, "package.json"), `${JSON.stringify(manifest, null, 4)}\n`)
  fs.writeFileSync(path.join(dir, "index.html"), "<html></html>")
  return { top, dir }
}

test("the deck folder must be inside the repository and hold a package.json", () => {
  const { top, dir } = mkRepo()
  assert.equal(resolveDeck(top, "deck").dir, dir)
  assert.match(resolveDeck(top, "../elsewhere").error, /outside the repository/)
  assert.match(resolveDeck(top, "/").error, /outside the repository/)
  fs.mkdirSync(path.join(top, "empty"))
  assert.match(resolveDeck(top, "empty").error, /package\.json/)
})

test("a symlink leading out of the repository is refused", () => {
  const { top } = mkRepo()
  const outside = fs.realpathSync.native(mkTmp("deck-outside-"))
  fs.writeFileSync(path.join(outside, "package.json"), "{}")
  fs.symlinkSync(outside, path.join(top, "linked"))
  assert.match(resolveDeck(top, "linked").error, /outside the repository/)
})

test("a title that starts with a dash reaches the runner as its value", () => {
  assert.ok(runnerArgs({ dir: "/d", targets: ["zip"], title: "- Opening" }).includes("--title=- Opening"))
})

test("init and export refuse to write through a symlink that leaves the deck", async () => {
  const outside = fs.realpathSync.native(mkTmp("deck-outside-"))
  fs.writeFileSync(path.join(outside, "target.json"), '{"name":"x"}\n')

  const linkedManifest = mkRepo()
  fs.rmSync(path.join(linkedManifest.dir, "package.json"))
  fs.symlinkSync(path.join(outside, "target.json"), path.join(linkedManifest.dir, "package.json"))
  assert.match(initDeck({ top: linkedManifest.top, args: {} }).error, /package\.json.*outside the deck/)
  assert.equal(fs.readFileSync(path.join(outside, "target.json"), "utf8"), '{"name":"x"}\n')

  const linkedScripts = mkRepo()
  fs.symlinkSync(outside, path.join(linkedScripts.dir, "scripts"))
  assert.match(initDeck({ top: linkedScripts.top, args: {} }).error, /scripts\/export\.mjs.*outside the deck/)
  assert.deepEqual(fs.readdirSync(outside), ["target.json"])

  const linkedOutput = mkRepo()
  fs.symlinkSync(outside, path.join(linkedOutput.dir, "dist-standalone"))
  assert.match((await exportDeck({ top: linkedOutput.top, args: { targets: ["zip"] } })).error, /dist-standalone.*outside the deck/)
})

test("targets default to all three, keep their order and reject unknown names", () => {
  assert.deepEqual(normalizeTargets(undefined).targets, ["zip", "pdf", "mp4"])
  assert.deepEqual(normalizeTargets(["mp4", "zip"]).targets, ["zip", "mp4"])
  assert.match(normalizeTargets(["gif"]).error, /Unknown target/)
})

test("runner arguments are a plain vector with only the options that were given", () => {
  const args = runnerArgs({ dir: "/d", targets: ["pdf"], dwellS: 2, name: "a b; rm -rf /" })
  assert.equal(path.basename(args[0]), "export.mjs")
  assert.deepEqual(args.slice(1), ["pdf", "--deck", "/d", "--json", "--dwell=2", "--name=a b; rm -rf /"])
})

test("the runner result is read from its marked line among the progress output", () => {
  const output = `Building…\nDECK_EXPORT_RESULT ${JSON.stringify({ outputs: { zip: { file: "/x.zip" } } })}\n`
  assert.deepEqual(parseRunnerResult(output), { outputs: { zip: { file: "/x.zip" } } })
  assert.equal(parseRunnerResult("nothing here"), null)
})

test("init scaffolds the runner, merges npm scripts and ignore rules, and is idempotent", () => {
  const { top, dir } = mkRepo()
  const first = initDeck({ top, args: {} })
  assert.equal(first.status, "ok")
  assert.ok(first.files.created.includes("scripts/export.mjs"))
  assert.ok(first.files.created.includes("scripts/export/config.mjs"))
  assert.ok(!first.files.created.some((file) => file.includes(".test.")))
  assert.deepEqual(first.npm_scripts.added.sort(), Object.keys(NPM_SCRIPTS).sort())
  assert.deepEqual(first.gitignore_added, GITIGNORE_ENTRIES)
  assert.equal(first.ready, false)

  const manifestText = fs.readFileSync(path.join(dir, "package.json"), "utf8")
  assert.equal(JSON.parse(manifestText).scripts.dev, "vite")
  assert.match(manifestText, /^ {4}"name"/m)

  const second = initDeck({ top, args: {} })
  assert.deepEqual(second.files.created, [])
  assert.deepEqual(second.files.skipped, [])
  assert.deepEqual(second.npm_scripts, { added: [], conflicts: [] })
  assert.deepEqual(second.gitignore_added, [])
  assert.equal(fs.readFileSync(path.join(dir, "package.json"), "utf8"), manifestText)
})

test("init keeps files and scripts the deck already changed and says so", () => {
  const { top, dir } = mkRepo({ name: "pitch", scripts: { "export:pdf": "custom" } })
  fs.mkdirSync(path.join(dir, "scripts"))
  fs.writeFileSync(path.join(dir, "scripts", "export.mjs"), "// mine\n")
  fs.writeFileSync(path.join(dir, ".gitignore"), "node_modules")

  const result = initDeck({ top, args: {} })
  assert.deepEqual(result.files.skipped, ["scripts/export.mjs"])
  assert.equal(fs.readFileSync(path.join(dir, "scripts", "export.mjs"), "utf8"), "// mine\n")
  assert.deepEqual(result.npm_scripts.conflicts, ["export:pdf"])
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).scripts["export:pdf"], "custom")
  assert.equal(fs.readFileSync(path.join(dir, ".gitignore"), "utf8"), "node_modules\nexport/\ndist-standalone/\n")
})

test("init reports what the deck still lacks without touching vite.config", () => {
  const { top, dir } = mkRepo()
  fs.writeFileSync(path.join(dir, "vite.config.ts"), "export default {}\n")
  const result = initDeck({ top, args: {} })
  const standalone = result.checks.find((check) => check.id === "vite-standalone")
  assert.equal(standalone.ok, false)
  assert.match(standalone.fix, /standalone/)
  assert.equal(fs.readFileSync(path.join(dir, "vite.config.ts"), "utf8"), "export default {}\n")
})

test("export validates its arguments before running anything", async () => {
  const { top, dir } = mkRepo()
  assert.match((await exportDeck({ top, args: { deck_dir: "../x" } })).error, /outside the repository/)
  assert.match((await exportDeck({ top, args: { dwell_s: -1 } })).error, /dwell_s/)
  assert.match((await exportDeck({ top, args: { readme: "../secret.txt" } })).error, /outside the repository/)
  assert.match((await exportDeck({ top, args: { name: "x", readme: "deck/missing.txt" } })).error, /not a file/)
  assert.deepEqual(fs.readdirSync(dir).sort(), ["index.html", "package.json"])
})

test("export from a deck without the standalone build fails as an environment problem", async () => {
  const { top } = mkRepo()
  const result = await exportDeck({ top, args: { targets: ["zip"] } })
  assert.equal(result.status, "error")
  assert.equal(result.failure_class, "env")
  assert.match(result.output, /vite-standalone/)
})

test("an unsafe output name is rejected by the runner", async () => {
  const { top } = mkRepo()
  const result = await exportDeck({ top, args: { targets: ["zip"], name: "../escape" } })
  assert.equal(result.status, "error")
  assert.equal(result.failure_class, "unclassified")
  assert.match(result.output, /--name/)
})
