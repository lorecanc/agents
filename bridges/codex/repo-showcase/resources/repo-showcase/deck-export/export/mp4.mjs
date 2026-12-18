import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { advance, countSteps, launchBrowser, openDeck, sleep, waitUntilSettled } from "./browser.mjs"
import { run } from "./run.mjs"

const FPS = 30
const FIRST_FRAME_TIMEOUT_MS = 5_000

/**
 * The screencast only emits a frame when the page changes, so each frame is kept with its own
 * timestamp and shown until the next one arrives: still slides become long single frames.
 */
async function startRecording(page, framesDir, viewport) {
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  const writes = []
  let clockOffset = null

  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const timestamp = metadata.timestamp
    clockOffset ??= timestamp - Date.now() / 1000
    const file = path.join(framesDir, `frame-${String(frames.length).padStart(6, "0")}.jpg`)
    frames.push({ file, timestamp })
    writes.push(writeFile(file, Buffer.from(data, "base64")))
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {})
  })

  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 95,
    maxWidth: viewport.width,
    maxHeight: viewport.height,
    everyNthFrame: 1,
  })
  const waitedSince = Date.now()
  while (frames.length === 0) {
    if (Date.now() - waitedSince > FIRST_FRAME_TIMEOUT_MS) throw new Error("The browser produced no video frames.")
    await sleep(25)
  }

  return {
    async stop() {
      const endTimestamp = Date.now() / 1000 + clockOffset
      await cdp.send("Page.stopScreencast")
      await Promise.all(writes)
      return { frames, endTimestamp }
    },
  }
}

export function concatList({ frames, endTimestamp }) {
  const lines = frames.map(({ file, timestamp }, index) => {
    const until = index + 1 < frames.length ? frames[index + 1].timestamp : endTimestamp
    return `file '${file}'\nduration ${Math.max(until - timestamp, 0.001).toFixed(4)}`
  })
  lines.push(`file '${frames[frames.length - 1].file}'`)
  return lines.join("\n")
}

export async function exportMp4(config, { dwellSeconds, settleMs }) {
  const workDir = await mkdtemp(path.join(os.tmpdir(), "deck-export-mp4-"))
  const browser = await launchBrowser(config)
  try {
    const context = await browser.newContext({ viewport: config.viewport, deviceScaleFactor: 1 })
    const page = await openDeck(context, config)
    const total = await countSteps(page, config)
    if (total === 0) throw new Error(`No slides found with "${config.progressSelector}".`)
    await waitUntilSettled(page, config, settleMs)

    const recording = await startRecording(page, workDir, config.viewport)
    for (let step = 0; step < total; step += 1) {
      if (step > 0) {
        await advance(page)
        await waitUntilSettled(page, config, settleMs)
      }
      console.error(`  slide ${step + 1}/${total}`)
      await sleep(dwellSeconds * 1000)
    }
    const captured = await recording.stop()
    await context.close()

    const listPath = path.join(workDir, "frames.txt")
    await writeFile(listPath, concatList(captured))
    await mkdir(config.exportDir, { recursive: true })
    const target = path.join(config.exportDir, `${config.name}.mp4`)
    await run("ffmpeg", [
      "-y", "-loglevel", "error",
      "-f", "concat", "-safe", "0", "-i", listPath,
      "-vf", `fps=${FPS},format=yuv420p`,
      "-c:v", "libx264", "-preset", "slow", "-crf", "17",
      "-movflags", "+faststart",
      target,
    ])
    return { target, slides: total, frames: captured.frames.length }
  } finally {
    await browser.close()
    await rm(workDir, { recursive: true, force: true })
  }
}
