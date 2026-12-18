import { createRequire } from "node:module"
import path from "node:path"
import { EnvError } from "./config.mjs"

const CAMERA_STILL_MS = 300
const CAMERA_TIMEOUT_MS = 10_000

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** playwright-core is the deck's own dependency, so it is resolved from the deck, wherever this script lives. */
export function loadPlaywright(deckRoot) {
  try {
    return createRequire(path.join(deckRoot, "package.json"))("playwright-core")
  } catch {
    throw new EnvError(`playwright-core is not installed in ${deckRoot}: run "npm i -D playwright-core" there.`)
  }
}

export async function launchBrowser(config) {
  const { chromium } = loadPlaywright(config.deckRoot)
  try {
    return await chromium.launch({
      headless: true,
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
      args: ["--autoplay-policy=no-user-gesture-required"],
    })
  } catch (error) {
    throw new EnvError(`Cannot start Chrome (${error.message.split("\n")[0]}). Install Google Chrome or set CHROME_PATH.`)
  }
}

export function countSteps(page, config) {
  return page.locator(config.progressSelector).count()
}

const readHashStep = (page) => page.evaluate(() => Number(location.hash.replace("#step-", "")))

async function waitForStep(page, index) {
  await page.waitForFunction((expected) => location.hash === `#step-${expected}`, index, { timeout: 5_000 })
}

export async function goToStepByHash(page, index) {
  await page.evaluate((i) => {
    location.hash = `#step-${i}`
  }, index)
  await waitForStep(page, index)
}

export async function advance(page) {
  const before = await readHashStep(page)
  await page.keyboard.press("ArrowRight")
  await waitForStep(page, before + 1)
}

function waitForCameraStill(page, config) {
  return page.evaluate(
    ({ selector, stillMs, timeoutMs }) =>
      new Promise((resolve, reject) => {
        const signature = () =>
          [...document.querySelectorAll(selector)].map((element) => getComputedStyle(element).transform).join("|")
        const started = performance.now()
        let last = signature()
        let stableSince = started
        const tick = (now) => {
          const current = signature()
          if (current !== last) {
            last = current
            stableSince = now
          }
          if (now - stableSince >= stillMs) return resolve()
          if (now - started >= timeoutMs) return reject(new Error("The camera never stopped moving."))
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
    { selector: config.cameraSelector, stillMs: CAMERA_STILL_MS, timeoutMs: CAMERA_TIMEOUT_MS },
  )
}

async function waitForLiveScreens(page) {
  for (const frame of page.frames().filter((candidate) => candidate !== page.mainFrame())) {
    await frame.waitForLoadState("load")
    await frame.waitForFunction(() => (document.getElementById("root")?.childElementCount ?? 0) > 0)
  }
}

/** Camera stopped, live screens rendered, then `extraMs` for the entrance animations. */
export async function waitUntilSettled(page, config, extraMs) {
  await waitForLiveScreens(page)
  await waitForCameraStill(page, config)
  await sleep(extraMs)
}

export async function openDeck(context, config, firstStep = 0) {
  const page = await context.newPage()
  await page.goto(`${config.deckUrl}#step-${firstStep}`)
  await page.waitForSelector(config.stageSelector)
  return page
}
