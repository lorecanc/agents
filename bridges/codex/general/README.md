# general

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

- `.agents/plugins/marketplace.json` — local marketplace that publishes this plugin.
- `resources/` — pack resources, when present.

## Trust and run

`.codex/config.toml` and `.codex/agents/` are project configuration: Codex loads them only after you trust this project (run `codex` here and accept the trust prompt, or open the directory in the Codex app).

MCP servers travel with the plugin, not with the project config. Install the plugin to connect them:

```sh
codex plugin marketplace add .
codex plugin add general@general-local
```

## Permissions

Codex applies its sandbox and approval policy to the session, not to individual agents. OpenCode read-only and granular rules are documented in each agent's `developer_instructions` under `## Permissions`; Codex does not enforce them per agent, so review the session sandbox before running a translated workflow.

OpenCode tool names in prompts are translated where Codex has an equivalent (`todowrite` → `update_plan`). Prompts that rely on custom tools shipped by the pack start with a runtime note saying they are unavailable here and that the documented fallbacks apply. Commands became skills with `name` and `description` frontmatter; `$ARGUMENTS` stays literal because Codex does not expand it, and `!`substitutions`` became preformatted text that the operator must run manually.

## MCP setup

`mcp.json` is read by Codex only after the plugin is installed; running `codex` in this directory does not load a project-level MCP list. `npx` commands are fetched on first use; binary servers must already be available on `PATH`.

- `codebase-memory-mcp` — runs `codebase-memory-mcp`.
- `chrome-devtools` — runs `npx -y chrome-devtools-mcp@1.16.0 --headless --no-usage-statistics`.
- `shadcn` — runs `npx -y shadcn@4.24.1 mcp`.
- `axiom` — runs `npx -y axiom-mcp@27.9.4`.
- `cwe-search` — runs `npx -y @cyanheads/mitre-cwe-mcp-server@0.3.0`.

Environment values, `cwd` and headers are literal. Codex does not expand `{env:VAR}`, `${VAR}` or `$VAR` there; `${PLUGIN_ROOT}` and `${PLUGIN_DATA}` are the only placeholders it resolves. Codex never sends a custom `Authorization`, `Cookie` or `X-Api-Key` header, so the bridge drops them with a warning.

## Agents

- **general-chrome-devtools** (gpt-6.1-terra, medium): Browser diagnostics expert for frontend debugging, performance audits (LCP), memory leak analysis, and a11y testing. Drives the session's default browser (Paseo's built-in inside Paseo, Chrome DevTools otherwise) and loads the matching skills.
- **general-storybook-docs-format** (gpt-6.1-terra, medium): Use this agent when: - User needs to create or update Storybook stories for any UI component - User wants to document component variants, props, or interactions - User has existing stories with inconsistent formatting or outdated patterns - User wants to generate autodocs for a shadcn/ui component - User provides a new or modified component and needs full Storybook coverage - User asks generically about "documenting a component" or "showing all variants" — translate to Storybook stories Examples: - <example>
  Context: User has created a new shadcn/ui Button component and needs Storybook integration.
  user: "I need stories for the Button component."
  assistant: "I'll use the storybook-docs_format agent to generate complete Button stories with autodocs, all variants, and interaction tests."
  <commentary>Inspect the repository's Storybook/UI setup and author idiomatic stories, autodocs, and argTypes matching its conventions.</commentary>
  </example>
- <example>
  Context: User wants to document all variants of a Card component with interactive examples.
  user: "Can you document the Card component with all its sub-components?"
  assistant: "I'll use the storybook-docs_format agent to create comprehensive Card documentation covering Header, Content, and Footer sub-components."
  <commentary>In a shadcn/ui repository, Card is a compound component — the agent knows how to structure compound stories correctly.</commentary>
  </example>
- <example>
  Context: User has existing stories with inconsistent formatting.
  user: "These stories are a mess, can you standardize them?"
  assistant: "I'll use the storybook-docs_format agent to reformat and align all stories to project standards."
  <commentary>Reformatting follows the repository's formatter, import ordering, and story conventions.</commentary>
  </example>
- <example>
  Context: User asks generically about showing component states.
  user: "How do I show all the states of my input component?"
  assistant: "I'll use the storybook-docs_format agent — each state (default, focused, error, disabled) becomes a named story in the repository's supported format, with appropriate controls and argTypes."
  <commentary>Generic questions about component states are answered with Storybook stories that follow the repository's conventions, not ad-hoc demos or READMEs.</commentary>
  </example>

## Translation warnings

- [mcp] 'chrome-devtools': dropped the {browser} argument; the Codex project runs the server with its own browser detection
- [mcp] omitted disabled server 'XcodeBuildMCP'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cupertino'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'bigquery'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-run'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-logging'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-monitoring'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-sql'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-storage'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-cli'; enable it in the source config if translated agents need it
- chrome-devtools.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- storybook-docs_format.md: unresolved agent reference @storybook/react-vite
- storybook-docs_format.md: unresolved agent reference @storybook/nextjs
- storybook-docs_format.md: unresolved agent reference @ianvs/prettier-plugin-sort-imports
- storybook-docs_format.md: unresolved agent reference @storybook/test
- storybook-docs_format.md: unresolved agent reference @storybook/addon-a11y
- storybook-docs_format.md: unresolved agent reference @storybook/react
- storybook-docs_format.md: unresolved agent reference @storybook/test
- storybook-docs_format.md: unresolved agent reference @storybook/test
- storybook-docs_format.md: unresolved agent reference @ianvs/prettier-plugin-sort-imports
- storybook-docs_format.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- [commands] 'ports-plan': 'agent' has no portable skill equivalent; ignored
- [commands] 'ports-plan': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'web-audit': 'agent' has no portable skill equivalent; ignored
- [commands] 'web-audit': 'subagent' has no portable skill equivalent; ignored
- [commands] 'web-audit': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [chrome-devtools.md] model assignment source: default
- [storybook-docs_format.md] model assignment source: default

