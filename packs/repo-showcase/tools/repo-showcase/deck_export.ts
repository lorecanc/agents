import { tool } from "../toolkit/_tool.js"
import { repoInfo } from "../dev-tools/_repo.js"
import { exportDeck, initDeck, MAX_TTL_S } from "./_deck_export.js"

export default tool({
  description:
    "Export a spatial deck (the `spatial-repo-deck` layout: Vite app in `deck/`, `#step-N` hash per slide) as an offline zip (opens from a double-clicked index.html), a PDF (one page per slide) or an MP4 (real recording with the camera moves). " +
    "`init` copies the export runner into the deck (`scripts/export.mjs`, `scripts/export/`), adds the `export:zip|pdf|mp4|all` npm scripts and the `export/` and `dist-standalone/` ignore rules, never overwrites a changed file, and reports what is still missing (standalone mode in vite.config, playwright-core, Chrome, ffmpeg, zip). It installs nothing and does not edit vite.config. " +
    "`export` builds the offline bundle and writes `<deck_dir>/export/<name>.zip|pdf|mp4` (it needs no `init`). The result lists each file with its page, slide and frame counts; a failure carries a class (`env` when Chrome, ffmpeg, zip, playwright-core or the vite standalone mode is missing, `timeout`, `aborted`, `unclassified`) and the output tail. The MP4 takes minutes: call it on its own, and run it again only after fixing the cause.",
  args: {
    action: tool.schema.enum(["init", "export"]).describe("init: scaffold the runner into the deck and check the environment; export: build and write the files."),
    deck_dir: tool.schema.string().optional().describe("Repo-relative deck folder (default `deck`)."),
    targets: tool.schema.array(tool.schema.enum(["zip", "pdf", "mp4"])).optional().describe("Exports to produce (default all three). A build is shared by the chosen targets."),
    dwell_s: tool.schema.number().optional().describe("MP4: seconds each slide stays still (default 3)."),
    settle_ms: tool.schema.number().optional().describe("PDF and MP4: ms to wait after the camera stops, for entrance animations (default 600)."),
    name: tool.schema.string().optional().describe("File and folder name of the outputs (default: package.json name). Letters, digits, `.`, `_`, `-`."),
    title: tool.schema.string().optional().describe("PDF title (default: the name)."),
    readme: tool.schema.string().optional().describe("Repo-relative text file placed in the zip (default: a short English note)."),
    ttl_s: tool.schema.number().optional().describe(`Maximum run time in seconds for export (default 1200, at most ${MAX_TTL_S}).`),
  },
  async execute(args, context) {
    const info = repoInfo(context.directory || context.worktree)
    if (!info) return JSON.stringify({ status: "error", error: "not a git repository" })
    try {
      const result = args.action === "init" ? initDeck({ top: info.top, args }) : await exportDeck({ top: info.top, args, signal: context.abort })
      return JSON.stringify(result, null, 2)
    } catch (e: any) {
      return JSON.stringify({ status: "error", error: `deck_export failed: ${e && e.message}` })
    }
  },
})
