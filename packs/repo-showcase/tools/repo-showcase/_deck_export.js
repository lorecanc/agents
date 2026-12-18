// Helpers of the deck_export tool: resolving the deck folder, running the export runner as a bounded child
// process, and scaffolding the same runner into a deck so it can be re-run with plain npm scripts.

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { isInside, realpathLoose } from "../dev-tools/_repo.js"
import { runCommand, shQuote } from "../dev-tools/_run.js"
import { ENV_EXIT_CODE, RESULT_PREFIX, TARGETS } from "../../resources/repo-showcase/deck-export/export/config.mjs"
import { checkEnvironment } from "../../resources/repo-showcase/deck-export/export/doctor.mjs"

export const DEFAULT_TTL_S = 1200
export const MAX_TTL_S = 3600
export const NPM_SCRIPTS = {
  "export:zip": "node scripts/export.mjs zip",
  "export:pdf": "node scripts/export.mjs pdf",
  "export:mp4": "node scripts/export.mjs mp4",
  "export:all": "node scripts/export.mjs all",
}
export const GITIGNORE_ENTRIES = ["export/", "dist-standalone/"]

const RUNNER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../resources/repo-showcase/deck-export")

const fail = (error) => ({ status: "error", error })

/** The deck folder, which must sit inside the repository and hold a package.json. */
export function resolveDeck(top, deckDir = "deck") {
  const root = realpathLoose(top)
  const dir = realpathLoose(path.resolve(root, deckDir))
  if (!isInside(root, dir)) return fail(`deck_dir "${deckDir}" is outside the repository.`)
  if (!fs.existsSync(path.join(dir, "package.json"))) return fail(`No package.json in "${deckDir}": pass the deck folder as deck_dir.`)
  return { dir, root }
}

/** Paths the tool or the runner write or empty must not lead out of the deck through a symlink. */
function escapingPath(dir, relativePaths) {
  return relativePaths.find((rel) => !isInside(dir, realpathLoose(path.join(dir, rel))))
}

function confineWrites(dir, relativePaths) {
  const escaping = escapingPath(dir, relativePaths)
  return escaping ? fail(`"${escaping}" resolves outside the deck folder (a symlink?): refusing to write there.`) : null
}

function resolveRepoFile(root, file) {
  const resolved = realpathLoose(path.resolve(root, file))
  if (!isInside(root, resolved)) return fail(`"${file}" is outside the repository.`)
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return fail(`"${file}" is not a file.`)
  return { file: resolved }
}

function nonNegative(value, name) {
  if (value === undefined) return {}
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return fail(`${name} must be a non-negative number.`)
  return { value }
}

export function normalizeTargets(targets) {
  const list = targets?.length ? targets : TARGETS
  const unknown = list.filter((target) => !TARGETS.includes(target))
  if (unknown.length) return fail(`Unknown target(s): ${unknown.join(", ")}. Valid: ${TARGETS.join(", ")}.`)
  return { targets: TARGETS.filter((target) => list.includes(target)) }
}

/** Argument vector of the runner, from validated tool arguments. */
export function runnerArgs({ dir, targets, dwellS, settleMs, name, title, readme }) {
  const args = [path.join(RUNNER_DIR, "export.mjs"), ...targets, "--deck", dir, "--json"]
  if (dwellS !== undefined) args.push(`--dwell=${dwellS}`)
  if (settleMs !== undefined) args.push(`--settle=${settleMs}`)
  // `--opt=value` keeps a value that starts with a dash from being read as another option.
  if (name) args.push(`--name=${name}`)
  if (title) args.push(`--title=${title}`)
  if (readme) args.push(`--readme=${readme}`)
  return args
}

export function parseRunnerResult(output) {
  const line = output.split("\n").find((candidate) => candidate.startsWith(RESULT_PREFIX))
  if (!line) return null
  try {
    return JSON.parse(line.slice(RESULT_PREFIX.length))
  } catch {
    return null
  }
}

export async function exportDeck({ top, args, signal }) {
  const deck = resolveDeck(top, args.deck_dir)
  if (deck.error) return deck
  const selected = normalizeTargets(args.targets)
  if (selected.error) return selected
  const dwell = nonNegative(args.dwell_s, "dwell_s")
  if (dwell.error) return dwell
  const settle = nonNegative(args.settle_ms, "settle_ms")
  if (settle.error) return settle
  const ttl = nonNegative(args.ttl_s, "ttl_s")
  if (ttl.error) return ttl
  let readme
  if (args.readme) {
    const resolved = resolveRepoFile(deck.root, args.readme)
    if (resolved.error) return resolved
    readme = resolved.file
  }

  const argv = runnerArgs({
    dir: deck.dir,
    targets: selected.targets,
    dwellS: dwell.value,
    settleMs: settle.value,
    name: args.name,
    title: args.title,
    readme,
  })
  const escaping = confineWrites(deck.dir, ["package.json", "export", "dist-standalone"])
  if (escaping) return escaping
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const run = await runCommand(["node", ...argv].map(shQuote).join(" "), {
    cwd: deck.dir,
    env,
    timeoutMs: Math.min(ttl.value ?? DEFAULT_TTL_S, MAX_TTL_S) * 1000,
    signal,
  })

  const result = parseRunnerResult(run.output)
  if (run.exitCode === 0 && result) return { status: "ok", ...result, duration_ms: run.durationMs }
  const failureClass = run.timedOut ? "timeout" : run.aborted ? "aborted" : run.exitCode === ENV_EXIT_CODE ? "env" : "unclassified"
  return { status: "error", failure_class: failureClass, exit_code: run.exitCode, duration_ms: run.durationMs, output: run.output }
}

function runnerFiles() {
  const files = [{ from: "export.mjs", to: "scripts/export.mjs" }]
  for (const name of fs.readdirSync(path.join(RUNNER_DIR, "export")).sort()) {
    if (name.endsWith(".mjs") && !name.includes(".test.")) files.push({ from: `export/${name}`, to: `scripts/export/${name}` })
  }
  return files
}

function copyRunner(dir) {
  const report = { created: [], unchanged: [], skipped: [] }
  for (const { from, to } of runnerFiles()) {
    const source = fs.readFileSync(path.join(RUNNER_DIR, from))
    const target = path.join(dir, to)
    if (fs.existsSync(target)) {
      report[fs.readFileSync(target).equals(source) ? "unchanged" : "skipped"].push(to)
      continue
    }
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, source)
    report.created.push(to)
  }
  return report
}

function mergeNpmScripts(dir) {
  const file = path.join(dir, "package.json")
  const raw = fs.readFileSync(file, "utf8")
  const manifest = JSON.parse(raw)
  const scripts = manifest.scripts ?? {}
  const report = { added: [], conflicts: [] }
  for (const [name, command] of Object.entries(NPM_SCRIPTS)) {
    if (scripts[name] === undefined) {
      scripts[name] = command
      report.added.push(name)
    } else if (scripts[name] !== command) report.conflicts.push(name)
  }
  if (report.added.length) {
    const indent = /^([ \t]+)"/m.exec(raw)?.[1] ?? "  "
    fs.writeFileSync(file, `${JSON.stringify({ ...manifest, scripts }, null, indent)}${raw.endsWith("\n") ? "\n" : ""}`)
  }
  return report
}

function updateGitignore(dir) {
  const file = path.join(dir, ".gitignore")
  const raw = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : ""
  const present = new Set(raw.split(/\r?\n/).map((line) => line.trim()))
  const missing = GITIGNORE_ENTRIES.filter((entry) => !present.has(entry))
  if (missing.length) fs.writeFileSync(file, `${raw}${raw === "" || raw.endsWith("\n") ? "" : "\n"}${missing.join("\n")}\n`)
  return missing
}

/** Copies the runner into the deck, adds the npm scripts and ignore rules, then reports what is still missing. */
export function initDeck({ top, args }) {
  const deck = resolveDeck(top, args.deck_dir)
  if (deck.error) return deck
  const escaping = confineWrites(deck.dir, ["package.json", ".gitignore", ...runnerFiles().map(({ to }) => to)])
  if (escaping) return escaping
  const files = copyRunner(deck.dir)
  const scripts = mergeNpmScripts(deck.dir)
  const gitignore = updateGitignore(deck.dir)
  const checks = checkEnvironment(deck.dir)
  return {
    status: "ok",
    deck: deck.dir,
    files,
    npm_scripts: scripts,
    gitignore_added: gitignore,
    checks: checks.map(({ id, ok, detail, fix }) => (ok ? { id, ok, detail } : { id, ok, detail, fix })),
    ready: checks.every((check) => check.ok),
  }
}
