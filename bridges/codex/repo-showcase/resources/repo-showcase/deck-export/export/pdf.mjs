import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { countSteps, goToStepByHash, launchBrowser, openDeck, waitUntilSettled } from "./browser.mjs"

export function pdfHtml(images, { title, viewport }) {
  const pages = images.map((src) => `<img src="${src}">`).join("")
  const safeTitle = String(title).replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
  return `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title><style>
    @page { size: ${viewport.width}px ${viewport.height}px; margin: 0 }
    html, body { margin: 0; background: #000 }
    img { display: block; width: ${viewport.width}px; height: ${viewport.height}px; break-after: page }
    img:last-child { break-after: auto }
  </style></head><body>${pages}</body></html>`
}

export async function exportPdf(config, { settleMs }) {
  const { viewport } = config
  const browser = await launchBrowser(config)
  try {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
    const page = await openDeck(context, config)
    const total = await countSteps(page, config)
    if (total === 0) throw new Error(`No slides found with "${config.progressSelector}".`)
    const shots = []
    for (let step = 0; step < total; step += 1) {
      if (step > 0) await goToStepByHash(page, step)
      await waitUntilSettled(page, config, settleMs)
      const png = await page.screenshot({ type: "png" })
      shots.push(`data:image/png;base64,${png.toString("base64")}`)
      console.error(`  slide ${step + 1}/${total}`)
    }
    await context.close()

    const workDir = await mkdtemp(path.join(os.tmpdir(), "deck-export-pdf-"))
    try {
      const htmlPath = path.join(workDir, "slides.html")
      await writeFile(htmlPath, pdfHtml(shots, { title: config.title, viewport }))
      const printContext = await browser.newContext()
      const printPage = await printContext.newPage()
      await printPage.goto(`file://${htmlPath}`)
      await mkdir(config.exportDir, { recursive: true })
      const target = path.join(config.exportDir, `${config.name}.pdf`)
      await printPage.pdf({
        path: target,
        width: `${viewport.width}px`,
        height: `${viewport.height}px`,
        printBackground: true,
        preferCSSPageSize: true,
      })
      await printContext.close()
      return { target, pages: total }
    } finally {
      await rm(workDir, { recursive: true, force: true })
    }
  } finally {
    await browser.close()
  }
}
