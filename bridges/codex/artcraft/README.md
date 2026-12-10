# artcraft

This directory is a generated Codex plugin in the portable Agent Plugins 1.0.0 layout, translated from the canonical OpenCode source agents. Source agents are unchanged.

> **Generated output.** Do not edit this directory directly. Change the pack's agents or `bridges/translation-config.json`, then regenerate with the manager.

## Source and configuration

Agent prompts come from the bridged pack. Translation roles, tiers, model overrides, prefix, and output options come from `bridges/translation-config.json`; MCP declarations are merged from the `opencode.json` of the pack and the packs it requires.

## Portable layout

- `plugin.json` — Agent Plugins 1.0.0 manifest with only `$schema`, `name`, `version`, `description` and `author`.
- `skills/` — pack skills, translated commands and translated agent prompts, each under `skills/<name>/SKILL.md`.

- `AGENTS.md` — the pack's repository instructions, copied byte-for-byte.
- `.codex/agents/*.toml` — project-scoped subagent definitions.

- `.agents/plugins/marketplace.json` — local marketplace that publishes this plugin.
- `resources/` — pack resources, when present.

## Trust and run

`.codex/config.toml` and `.codex/agents/` are project configuration: Codex loads them only after you trust this project (run `codex` here and accept the trust prompt, or open the directory in the Codex app).

MCP servers travel with the plugin, not with the project config. Install the plugin to connect them:

```sh
codex plugin marketplace add .
codex plugin add artcraft@artcraft-local
```

## Permissions

Codex applies its sandbox and approval policy to the session, not to individual agents. OpenCode read-only and granular rules are documented in each agent's `developer_instructions` under `## Permissions`; Codex does not enforce them per agent, so review the session sandbox before running a translated workflow.

OpenCode tool names in prompts are translated where Codex has an equivalent (`todowrite` → `update_plan`). Prompts that rely on custom tools shipped by the pack start with a runtime note saying they are unavailable here and that the documented fallbacks apply. Commands became skills with `name` and `description` frontmatter; `$ARGUMENTS` stays literal because Codex does not expand it, and `!`substitutions`` became preformatted text that the operator must run manually.

## Translation warnings

- [mcp] omitted disabled server 'anicraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cadcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'craft-anything'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'deckcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'designcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'effectcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'figcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'filmcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'gridcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'lightcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'mailcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'materialcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'pdfcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'photocraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'solidcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'soundcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'texturecraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'vectorcraft'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'wordcraft'; enable it in the source config if translated agents need it
- [commands] 'artcraft-enable': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments

