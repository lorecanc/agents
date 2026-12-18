import { access } from "node:fs/promises"
import path from "node:path"
import { EnvError } from "./config.mjs"
import { run } from "./run.mjs"

const HTML_OF_ENTRY = { main: "index.html", demo: "demo.html" }

/** A config without a working standalone mode builds the normal site and leaves this folder empty or stale. */
export async function assertStandaloneOutput(config) {
  for (const entry of config.entries) {
    const file = path.join(config.standaloneDir, HTML_OF_ENTRY[entry])
    try {
      await access(file)
    } catch {
      throw new EnvError(`The standalone build did not produce ${file}. Check the standalone mode of vite.config (see templates/vite.standalone.snippet.ts).`)
    }
  }
}

/**
 * The offline build is one classic-script (IIFE) bundle per HTML entry, all in the same folder:
 * module scripts cannot run from a double-clicked file, and a single IIFE cannot hold two entries.
 * The deck's vite config reads DECK_ENTRY (main | demo) and `--mode standalone`.
 */
export async function buildStandalone(config) {
  for (const entry of config.entries) {
    await run("npx", ["vite", "build", "--mode", "standalone", "--logLevel", "warn"], {
      cwd: config.deckRoot,
      env: { ...process.env, DECK_ENTRY: entry },
    })
  }
  await assertStandaloneOutput(config)
}
