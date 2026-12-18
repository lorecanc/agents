import { accessSync, constants, readFileSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { EnvError } from "./config.mjs"

const VITE_CONFIGS = ["vite.config.ts", "vite.config.mts", "vite.config.js", "vite.config.mjs"]

const isExecutable = (file) => {
  try {
    if (!statSync(file).isFile()) return false
    accessSync(file, constants.X_OK)
    return true
  } catch {
    return false
  }
}

/** Looks a command up on PATH without running it (no shell involved). */
export function which(command, env = process.env, platform = process.platform) {
  const extensions = platform === "win32" ? (env.PATHEXT ?? ".EXE;.CMD").split(";") : [""]
  for (const dir of (env.PATH ?? "").split(path.delimiter).filter(Boolean)) {
    for (const extension of extensions) {
      const candidate = path.join(dir, command + extension)
      if (isExecutable(candidate)) return candidate
    }
  }
  return null
}

const CHROME_LOCATIONS = {
  darwin: () => ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"],
  linux: () => ["/opt/google/chrome/chrome"],
  win32: (env) =>
    [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA]
      .filter(Boolean)
      .map((base) => path.join(base, "Google", "Chrome", "Application", "chrome.exe")),
}

/** The Chrome that Playwright's `channel: "chrome"` would launch, or the one CHROME_PATH points at. */
export function findChrome(env = process.env, platform = process.platform) {
  if (env.CHROME_PATH) return isExecutable(env.CHROME_PATH) ? env.CHROME_PATH : null
  return (CHROME_LOCATIONS[platform]?.(env) ?? []).find(isExecutable) ?? null
}

function viteConfigSupportsStandalone(deckRoot) {
  const file = VITE_CONFIGS.map((name) => path.join(deckRoot, name)).find((candidate) => {
    try {
      return statSync(candidate).isFile()
    } catch {
      return false
    }
  })
  if (!file) return { ok: false, detail: "no vite.config found" }
  const source = readFileSync(file, "utf8")
  const ok = source.includes("standalone") && source.includes("DECK_ENTRY")
  return { ok, detail: ok ? path.basename(file) : `${path.basename(file)} has no "standalone" mode reading DECK_ENTRY` }
}

function playwrightResolvable(deckRoot) {
  try {
    createRequire(path.join(deckRoot, "package.json")).resolve("playwright-core")
    return true
  } catch {
    return false
  }
}

/** What the exporters need from the deck and the machine. `targets` say which exports each check gates. */
export function checkEnvironment(deckRoot, env = process.env) {
  const standalone = viteConfigSupportsStandalone(deckRoot)
  const chrome = findChrome(env)
  const ffmpeg = which("ffmpeg", env)
  const zip = which("zip", env)
  return [
    {
      id: "vite-standalone",
      targets: ["zip", "pdf", "mp4"],
      ok: standalone.ok,
      detail: standalone.detail,
      fix: 'Add the standalone build mode to vite.config (see templates/vite.standalone.snippet.ts): `--mode standalone`, base "./", classic IIFE scripts, one entry per pass chosen with DECK_ENTRY.',
    },
    {
      id: "playwright-core",
      targets: ["pdf", "mp4"],
      ok: playwrightResolvable(deckRoot),
      detail: "resolved from the deck",
      fix: 'Run "npm i -D playwright-core" in the deck.',
    },
    {
      id: "chrome",
      targets: ["pdf", "mp4"],
      ok: chrome !== null,
      detail: chrome ?? "not found",
      fix: "Install Google Chrome or set CHROME_PATH to its executable.",
    },
    { id: "ffmpeg", targets: ["mp4"], ok: ffmpeg !== null, detail: ffmpeg ?? "not found", fix: "Install ffmpeg and put it on PATH." },
    { id: "zip", targets: ["zip"], ok: zip !== null, detail: zip ?? "not found", fix: "Install the zip command and put it on PATH." },
  ]
}

export function preflight(checks, targets) {
  const missing = checks.filter((check) => !check.ok && check.targets.some((target) => targets.includes(target)))
  if (missing.length === 0) return
  throw new EnvError(missing.map((check) => `${check.id}: ${check.detail}. ${check.fix}`).join("\n"))
}
