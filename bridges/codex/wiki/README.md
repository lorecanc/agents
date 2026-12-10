# wiki

This directory is a generated Codex plugin in the portable Agent Plugins 1.0.0 layout, translated from the canonical OpenCode source agents. Source agents are unchanged.

> **Generated output.** Do not edit this directory directly. Change the pack's agents or `bridges/translation-config.json`, then regenerate with the manager.

## Source and configuration

Agent prompts come from the bridged pack. Translation roles, tiers, model overrides, prefix, and output options come from `bridges/translation-config.json`; MCP declarations are merged from the `opencode.json` of the pack and the packs it requires.

## Portable layout

- `plugin.json` — Agent Plugins 1.0.0 manifest with only `$schema`, `name`, `version`, `description` and `author`.
- `skills/` — pack skills, translated commands and translated agent prompts, each under `skills/<name>/SKILL.md`.
- `mcp.json` — MCP servers in the portable schema; Codex connects them only when the plugin is installed.
- `AGENTS.md` — the pack's repository instructions, copied byte-for-byte.
- `.codex/agents/*.toml` — project-scoped subagent definitions.
- `.codex/config.toml` — project-scoped `[agents] max_depth`; the V1 engine reads it, the V2 runtime ignores it.
- `.agents/plugins/marketplace.json` — local marketplace that publishes this plugin.
- `resources/` — pack resources, when present.

## Trust and run

`.codex/config.toml` and `.codex/agents/` are project configuration: Codex loads them only after you trust this project (run `codex` here and accept the trust prompt, or open the directory in the Codex app).

MCP servers travel with the plugin, not with the project config. Install the plugin to connect them:

```sh
codex plugin marketplace add .
codex plugin add wiki@wiki-local
```

## Permissions

Codex applies its sandbox and approval policy to the session, not to individual agents. OpenCode read-only and granular rules are documented in each agent's `developer_instructions` under `## Permissions`; Codex does not enforce them per agent, so review the session sandbox before running a translated workflow.

OpenCode tool names in prompts are translated where Codex has an equivalent (`todowrite` → `update_plan`). Prompts that rely on custom tools shipped by the pack start with a runtime note saying they are unavailable here and that the documented fallbacks apply. Commands became skills with `name` and `description` frontmatter; `$ARGUMENTS` stays literal because Codex does not expand it, and `!`substitutions`` became preformatted text that the operator must run manually.

## MCP setup

`mcp.json` is read by Codex only after the plugin is installed; running `codex` in this directory does not load a project-level MCP list. `npx` commands are fetched on first use; binary servers must already be available on `PATH`.

- `codebase-memory-mcp` — runs `codebase-memory-mcp`.

Environment values, `cwd` and headers are literal. Codex does not expand `{env:VAR}`, `${VAR}` or `$VAR` there; `${PLUGIN_ROOT}` and `${PLUGIN_DATA}` are the only placeholders it resolves. Codex never sends a custom `Authorization`, `Cookie` or `X-Api-Key` header, so the bridge drops them with a warning.

## Per-agent permissions (not enforced)

Codex applies sandbox and approval policy to the whole session. Per-command and per-tool rules from OpenCode are documented here and in each agent's `developer_instructions`; Codex does not enforce them per agent.

<details><summary>wiki-analyzer (6 rules)</summary>

- allow: `find *`, `wc *`, `head *`, `cat *`, `ls *`, `tree *`

</details>

<details><summary>wiki-indexer (4 rules)</summary>

- allow: `find wiki/ *`, `cat wiki/*`, `ls wiki/*`, `date *`

</details>

<details><summary>wiki-orchestrator (1 rule)</summary>

- allow: `git *`

</details>

<details><summary>wiki-updater (4 rules)</summary>

- allow: `git diff *`, `git log *`, `git show *`, `cat *`

</details>

## Agents

- **wiki-analyzer** (gpt-6.1-terra, medium): Analyzes a codebase structure for wiki generation. Read-only — never modifies files.
- **wiki-indexer** (gpt-6.1-terra, medium): Maintains wiki/index.md, wiki/log.md, and wiki/glossary.md. Sole owner of these files.
- **wiki-orchestrator** (inherits the session model): Orchestrates wiki generation and updates. Decides flow and delegates to specialized subagents.
- **wiki-updater** (gpt-6.1-terra, medium): Analyzes git diff to determine which wiki pages need updating. Maps source file changes to wiki page impact.
- **wiki-writer** (gpt-6.1-terra, medium): Writes and updates individual wiki pages. Reads source code and produces structured markdown documentation.

## Translation warnings

- wiki-analyzer.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- wiki-indexer.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- wiki-orchestrator.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- wiki-updater.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- wiki-writer.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- [commands] 'wiki': 'agent' has no portable skill equivalent; ignored
- [commands] 'wiki': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'wiki': converted 9 !-substitution(s) to preformatted text that must be run manually
- [wiki-analyzer.md] model assignment source: default
- [wiki-indexer.md] model assignment source: default
- [wiki-updater.md] model assignment source: default
- [wiki-writer.md] model assignment source: default

