import { parseArgs } from "node:util"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { buildStandalone } from "./export/build.mjs"
import { ENV_EXIT_CODE, EnvError, RESULT_PREFIX, resolveConfig, TARGETS } from "./export/config.mjs"
import { checkEnvironment, preflight } from "./export/doctor.mjs"
import { exportMp4 } from "./export/mp4.mjs"
import { exportPdf } from "./export/pdf.mjs"
import { exportZip } from "./export/zip.mjs"

const USAGE = `Usage: node export.mjs <zip|pdf|mp4|all>... [options]

  --deck <dir>       deck folder (default: the folder above this script)
  --name <name>      file and folder name of the outputs (default: package.json name)
  --title <text>     title of the PDF (default: the name)
  --readme <file>    text file added to the zip (default: a short English note)
  --dwell 3          seconds each slide stays still before the next one (mp4)
  --settle 600       ms to wait after the camera stops, for entrance animations (pdf and mp4)
  --viewport 1920x1080
  --stage <css>      selector of the stage        (default: [data-testid="deck-stage-16x9"])
  --progress <css>   one match per slide          (default: nav[aria-label="Deck progress"] button)
  --camera <css>     elements moved by the camera (default: [style*="will-change"], .deck-world-grid)
  --json             print the result as one JSON line on stdout

Outputs go to <deck>/export/. Chrome (or CHROME_PATH), ffmpeg (mp4) and zip (zip) must be installed.
`

function readNumber(value, name) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`--${name} must be a non-negative number.`)
  return parsed
}

async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      deck: { type: "string", default: path.resolve(here, "..") },
      name: { type: "string" },
      title: { type: "string" },
      readme: { type: "string" },
      viewport: { type: "string" },
      stage: { type: "string" },
      progress: { type: "string" },
      camera: { type: "string" },
      dwell: { type: "string", default: "3" },
      settle: { type: "string", default: "600" },
      json: { type: "boolean", default: false },
    },
  })
  const selected = positionals.includes("all") ? TARGETS : TARGETS.filter((target) => positionals.includes(target))
  if (selected.length === 0 || positionals.some((word) => word !== "all" && !TARGETS.includes(word))) {
    console.error(USAGE)
    process.exit(1)
  }
  const dwellSeconds = readNumber(values.dwell, "dwell")
  const settleMs = readNumber(values.settle, "settle")
  const config = await resolveConfig(values)
  preflight(checkEnvironment(config.deckRoot), selected)

  console.error("Building the offline deck…")
  await buildStandalone(config)

  const outputs = {}
  for (const target of selected) {
    console.error(`Exporting ${target}…`)
    if (target === "zip") outputs.zip = { file: await exportZip(config) }
    if (target === "pdf") {
      const { target: file, pages } = await exportPdf(config, { settleMs })
      outputs.pdf = { file, pages }
    }
    if (target === "mp4") {
      const { target: file, slides, frames } = await exportMp4(config, { dwellSeconds, settleMs })
      outputs.mp4 = { file, slides, dwellSeconds, frames }
    }
    console.error(`  → ${outputs[target].file}`)
  }
  if (values.json) console.log(`${RESULT_PREFIX}${JSON.stringify({ deck: config.deckRoot, outputs })}`)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(error instanceof EnvError ? ENV_EXIT_CODE : 1)
})
