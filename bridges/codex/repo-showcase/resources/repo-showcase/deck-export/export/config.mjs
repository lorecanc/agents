import { readFile, stat } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"

export class EnvError extends Error {
  constructor(message) {
    super(message)
    this.name = "EnvError"
  }
}

export const TARGETS = ["zip", "pdf", "mp4"]
export const RESULT_PREFIX = "DECK_EXPORT_RESULT "
export const ENV_EXIT_CODE = 3

const DEFAULTS = {
  viewport: "1920x1080",
  stage: '[data-testid="deck-stage-16x9"]',
  progress: 'nav[aria-label="Deck progress"] button',
  camera: '[style*="will-change"], .deck-world-grid',
}

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export function parseViewport(value) {
  const match = /^(\d{2,5})x(\d{2,5})$/.exec(String(value))
  if (!match) throw new Error(`--viewport must look like 1920x1080, got "${value}".`)
  return { width: Number(match[1]), height: Number(match[2]) }
}

export function slugify(packageName) {
  const bare = String(packageName ?? "").replace(/^@[^/]+\//, "")
  const slug = bare.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "")
  return slug || "deck"
}

async function exists(file) {
  try {
    await stat(file)
    return true
  } catch {
    return false
  }
}

/** Everything the exporters need to know about one deck, resolved once. */
export async function resolveConfig(options) {
  const deckRoot = path.resolve(options.deck)
  const manifestPath = path.join(deckRoot, "package.json")
  if (!(await exists(manifestPath))) throw new Error(`No package.json in ${deckRoot}: pass the deck folder with --deck.`)
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"))

  const name = options.name ?? slugify(manifest.name)
  if (!SAFE_NAME.test(name)) throw new Error(`--name must start with a letter or digit and contain only letters, digits, ".", "_" and "-", got "${name}".`)

  if (!(await exists(path.join(deckRoot, "index.html")))) throw new Error(`No index.html in ${deckRoot}.`)
  const entries = (await exists(path.join(deckRoot, "demo.html"))) ? ["main", "demo"] : ["main"]

  const standaloneDir = path.join(deckRoot, "dist-standalone")
  return {
    deckRoot,
    name,
    title: options.title ?? name,
    viewport: parseViewport(options.viewport ?? DEFAULTS.viewport),
    stageSelector: options.stage ?? DEFAULTS.stage,
    progressSelector: options.progress ?? DEFAULTS.progress,
    cameraSelector: options.camera ?? DEFAULTS.camera,
    readmePath: options.readme ? path.resolve(options.readme) : null,
    entries,
    standaloneDir,
    exportDir: path.join(deckRoot, "export"),
    deckUrl: pathToFileURL(path.join(standaloneDir, "index.html")).href,
  }
}
