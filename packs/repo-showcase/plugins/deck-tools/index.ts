import { Plugin } from "@opencode/plugin"

import { toV2Tool, type ToolDef } from "../../tools/toolkit/_tool.js"
import deckExport from "../../tools/repo-showcase/deck_export.js"

const NAMESPACE = "deck"

const definitions: Array<[string, ToolDef]> = [["export", deckExport]]

export default Plugin.define({
  id: "deck-tools",
  async setup(ctx) {
    const directory = ctx.location.directory
    const tools = definitions.map(([name, def]) =>
      toV2Tool(def, {
        name,
        namespace: NAMESPACE,
        permission: `${NAMESPACE}_${name}`,
        directory,
        worktree: directory,
      }),
    )
    await ctx.tool.transform((editor) => {
      for (const t of tools) editor.add(t)
    })
  },
})
