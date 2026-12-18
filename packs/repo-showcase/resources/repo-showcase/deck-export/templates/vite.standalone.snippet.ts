// Merge into the deck's vite.config.ts. The offline build (`vite build --mode standalone`) must open from a
// double-clicked file: Chrome refuses module scripts and CORS-mode assets on `file:`, and an IIFE bundle holds one
// entry, so each HTML entry gets its own pass (the export script sets DECK_ENTRY=main, then DECK_ENTRY=demo).
import path from "node:path"
import { defineConfig, type Plugin } from "vite"

function classicScriptsForFileProtocol(): Plugin {
  return {
    name: "deck-classic-scripts",
    apply: "build",
    enforce: "post",
    transformIndexHtml: (html) =>
      html
        .replace(/<script type="module" crossorigin /g, "<script defer ")
        .replace(/ crossorigin(?==|>|\s)/g, ""),
  }
}

const standaloneEntries = { main: "index.html", demo: "demo.html" } as const

function standaloneBuild(entry: keyof typeof standaloneEntries) {
  return {
    outDir: path.resolve(__dirname, "dist-standalone"),
    emptyOutDir: entry === "main",
    modulePreload: false as const,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: path.resolve(__dirname, standaloneEntries[entry]),
      output: { format: "iife" as const, inlineDynamicImports: true },
    },
  }
}

export default defineConfig(({ mode }) => {
  const standalone = mode === "standalone"
  const entry = process.env.DECK_ENTRY === "demo" ? "demo" : "main"
  return {
    base: standalone ? "./" : "/",
    plugins: [/* the deck's own plugins, */ ...(standalone ? [classicScriptsForFileProtocol()] : [])],
    build: standalone ? standaloneBuild(entry) : {
      rollupOptions: { input: { main: path.resolve(__dirname, "index.html"), demo: path.resolve(__dirname, "demo.html") } },
    },
  }
})
