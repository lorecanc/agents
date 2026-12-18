import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { run } from "./run.mjs"

const DEFAULT_README = `Open index.html with Google Chrome or Edge (double click). No internet connection or server needed.

Keys: arrows or space to move on, O for the map, F for full screen, 1-9 and 0 to jump to a station.
A step can be opened directly with index.html#step-5.

Keep the whole folder together: index.html loads the other pages, assets/ and fonts/ from the same folder.
Firefox and Safari are not verified with this format.
`

export async function exportZip(config) {
  const staging = await mkdtemp(path.join(os.tmpdir(), "deck-export-zip-"))
  const target = path.join(config.exportDir, `${config.name}.zip`)
  try {
    const folder = path.join(staging, config.name)
    await cp(config.standaloneDir, folder, { recursive: true })
    const readmeName = config.readmePath ? path.basename(config.readmePath) : "README.txt"
    const readme = config.readmePath ? await readFile(config.readmePath, "utf8") : DEFAULT_README
    await writeFile(path.join(folder, readmeName), readme)
    await mkdir(config.exportDir, { recursive: true })
    await rm(target, { force: true })
    await run("zip", ["-r", "-q", "-X", target, config.name, "-x", "*.DS_Store"], { cwd: staging })
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
  return target
}
