import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { mkTmp } from "../../../../tools/dev-tools/_testutil.test.mjs"
import { parseViewport, resolveConfig, slugify } from "./config.mjs"
import { assertStandaloneOutput } from "./build.mjs"
import { checkEnvironment, findChrome, preflight, which } from "./doctor.mjs"
import { concatList } from "./mp4.mjs"
import { pdfHtml } from "./pdf.mjs"

function mkDeck(files = {}) {
  const dir = mkTmp("deck-export-")
  const all = { "package.json": JSON.stringify({ name: "@acme/Pitch Deck" }), "index.html": "<html></html>", ...files }
  for (const [name, content] of Object.entries(all)) fs.writeFileSync(path.join(dir, name), content)
  return dir
}

test("viewport parsing accepts WIDTHxHEIGHT only", () => {
  assert.deepEqual(parseViewport("1280x720"), { width: 1280, height: 720 })
  assert.throws(() => parseViewport("1280*720"), /--viewport/)
  assert.throws(() => parseViewport("x720"), /--viewport/)
})

test("the default name is the package name without scope, safe for file names", () => {
  assert.equal(slugify("@acme/Pitch Deck"), "pitch-deck")
  assert.equal(slugify(undefined), "deck")
})

test("config detects the demo entry, defaults the name and rejects unsafe names", async () => {
  const single = await resolveConfig({ deck: mkDeck() })
  assert.deepEqual(single.entries, ["main"])
  assert.equal(single.name, "pitch-deck")
  assert.equal(single.exportDir, path.join(single.deckRoot, "export"))

  const withDemo = await resolveConfig({ deck: mkDeck({ "demo.html": "<html></html>" }), name: "mine", viewport: "1280x720" })
  assert.deepEqual(withDemo.entries, ["main", "demo"])
  assert.deepEqual(withDemo.viewport, { width: 1280, height: 720 })

  await assert.rejects(resolveConfig({ deck: mkDeck(), name: "../escape" }), /--name/)
  await assert.rejects(resolveConfig({ deck: mkDeck(), name: ".." }), /--name/)
  await assert.rejects(resolveConfig({ deck: mkDeck(), name: "." }), /--name/)
  await assert.rejects(resolveConfig({ deck: mkTmp("deck-empty-") }), /package\.json/)
})

test("each screencast frame lasts until the next one and the last one until the end", () => {
  const list = concatList({
    frames: [
      { file: "/t/a.jpg", timestamp: 10 },
      { file: "/t/b.jpg", timestamp: 13.5 },
    ],
    endTimestamp: 14,
  })
  assert.equal(list, "file '/t/a.jpg'\nduration 3.5000\nfile '/t/b.jpg'\nduration 0.5000\nfile '/t/b.jpg'")
})

test("the PDF page size follows the viewport and the title is escaped", () => {
  const html = pdfHtml(["data:image/png;base64,AA"], { title: 'A & "B"', viewport: { width: 1280, height: 720 } })
  assert.match(html, /@page \{ size: 1280px 720px/)
  assert.match(html, /<title>A &#38; &#34;B&#34;<\/title>/)
  assert.equal(html.match(/<img /g).length, 1)
})

test("the environment check names what is missing for the selected targets only", () => {
  const deck = mkDeck({ "vite.config.ts": "export default {}" })
  const checks = checkEnvironment(deck, { PATH: "" })
  const failing = (targets) => {
    try {
      preflight(checks, targets)
      return ""
    } catch (error) {
      assert.equal(error.name, "EnvError")
      return error.message
    }
  }
  assert.match(failing(["zip"]), /vite-standalone/)
  assert.doesNotMatch(failing(["zip"]), /ffmpeg|chrome/)
  assert.match(failing(["mp4"]), /ffmpeg/)

  const ready = mkDeck({ "vite.config.ts": 'mode === "standalone" && process.env.DECK_ENTRY' })
  assert.equal(checkEnvironment(ready, { PATH: "" }).find((check) => check.id === "vite-standalone").ok, true)
})

test("PATH lookup finds executables only, and CHROME_PATH must point at one", () => {
  const bin = mkTmp("deck-bin-")
  const tool = path.join(bin, "zip")
  fs.writeFileSync(tool, "#!/bin/sh\n", { mode: 0o755 })
  fs.writeFileSync(path.join(bin, "ffmpeg"), "not executable", { mode: 0o644 })
  assert.equal(which("zip", { PATH: bin }, "linux"), tool)
  assert.equal(which("ffmpeg", { PATH: bin }, "linux"), null)
  assert.equal(findChrome({ CHROME_PATH: tool }), tool)
  assert.equal(findChrome({ CHROME_PATH: path.join(bin, "missing") }), null)
})

test("a build that left no standalone output is an environment problem", async () => {
  const deck = mkDeck({ "demo.html": "<html></html>" })
  const config = await resolveConfig({ deck })
  await assert.rejects(assertStandaloneOutput(config), (error) => error.name === "EnvError" && /index\.html/.test(error.message))
  fs.mkdirSync(config.standaloneDir)
  fs.writeFileSync(path.join(config.standaloneDir, "index.html"), "")
  await assert.rejects(assertStandaloneOutput(config), /demo\.html/)
  fs.writeFileSync(path.join(config.standaloneDir, "demo.html"), "")
  await assertStandaloneOutput(config)
})
