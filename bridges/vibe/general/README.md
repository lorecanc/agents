# general

This directory is a generated **Vibe plugin** (Agent Plugins 1.0 with the `ai.mistral.vibe` extension) translated from the canonical OpenCode source agents. Source agents are unchanged.

> **Generated output.** Do not edit this directory directly. Change the pack's agents or `bridges/translation-config.json`, then regenerate with the manager.

## Install

Copy this directory (or let the manager install it) into one of the plugin roots:

- `~/.vibe/plugins/general/` — user global: available in every session.
- `<project>/.vibe/plugins/general/` — project scope: available when that trusted folder is open.

New sessions pick the plugin up automatically; a live session needs `/reload-plugins` (or `/reload`). `/plugins` lists it with its components.

To keep it installed but off, list `general` in `disabled_plugins` (or `enabled_plugins`) in `config.toml`: the highest config layer that lists it decides, so a trusted project's `.vibe/config.toml` can turn on a plugin you turned off, and `disabled_plugins` wins within one layer.

## Source and configuration

Agent prompts come from the bridged pack. Translation roles, tiers, model overrides, prefix, and output options come from `bridges/translation-config.json`; MCP declarations are merged from the `opencode.json` of the pack and the packs it requires.

- `plugin.json` — Agent Plugins 1.0 manifest with the `ai.mistral.vibe` extension.
- `skills/` — pack skills plus the translated commands; each is a standard `SKILL.md` named `general:<skill>` at runtime. User-invocable command skills appear in the slash menu.
- `ai.mistral.vibe/agents/` — one TOML per translated subagent, named `<plugin>:<agent>` at runtime.
- `mcp.json` — MCP servers declared by the plugin.

All agents are also spawnable subagents, named `<plugin>:<agent>` at runtime: ask the model to delegate, or spawn them directly by name. Spawned subagents run with a reduced toolset — file access, session utilities, background processes and skills visible to their profile. Named children have no MCP or connector tools and cannot spawn children; a question they ask reaches the agent that spawned them, not you, so they answer it or ask you. The main agent gathers integration-derived facts and passes them in the delegation message.

### Model connection

Every agent follows the Vibe session's model by default: a tier model, a `modelMap` entry or an override pins `active_model` only when the translation config says so, and `inherit` restores the default. Vibe only accepts aliases defined in the `[[models]]` entries of its own configuration and refuses an agent file whose alias is unknown, so align any pinned tier model with the aliases of your Vibe installation. A `plugin.agent.invalid` diagnostic in the startup warnings names any refused agent file.

OpenCode tool names in prompts are rewritten where Vibe has an equivalent (`todowrite` → `todo`, `question` → `ask_user_question`, Task tool → `agents.spawn`, `read` → `read_file`, `write` → `write_file`). Prompts that rely on custom tools shipped by the pack start with a runtime note saying they are unavailable here and that the documented fallbacks apply. Commands were translated into user-invocable skills: their `$ARGUMENTS` placeholder became `$request`, and `!`substitutions`` became inline bash blocks.

## MCP setup

`mcp.json` declares the translated servers. `npx` commands are fetched on first use; binaries must already be available on `PATH`.

- `codebase-memory-mcp` — runs `codebase-memory-mcp` (Node.js, npm and network access required for npx).
- `chrome-devtools` — runs `npx -y chrome-devtools-mcp@1.16.0 --executable-path={browser} --headless --no-usage-statistics` (Node.js, npm and network access required for npx).
- `shadcn` — runs `npx -y shadcn@4.24.1 mcp` (Node.js, npm and network access required for npx).
- `axiom` — runs `npx -y axiom-mcp@27.9.4` (Node.js, npm and network access required for npx).
- `cwe-search` — runs `npx -y @cyanheads/mitre-cwe-mcp-server@0.3.0` (Node.js, npm and network access required for npx).

The plugin carries these servers as-is. Authenticated remote servers (and `{env:VAR}` headers) cannot be expressed in a plugin's static mcp.json: install them at the Vibe config level instead, for example `vibe mcp add <name> --url <url> --api-key-env <VAR>`, or via OAuth.

Commands may carry the `{browser}` placeholder: the manager's installer resolves it to this machine's browser (Chromium preferred over Chrome) and drops the argument when none is installed.

In a session, run `/mcp` (or `/mcp status`) to verify every server is connected.

## Vibe runtime limits

What each agent loses compared with the OpenCode source. Vibe hands a spawned subagent builtin file and process tools only, never with broader permissions than the parent agent:

- **chrome-devtools**: no shell (the source denies it); MCP servers `chrome-devtools`: unavailable to a spawned child, the main agent must pass the facts.
- **storybook-docs-format**: no shell (the source denies it); MCP servers `chrome-devtools`, `shadcn`: unavailable to a spawned child, the main agent must pass the facts.

## Agents

- **chrome-devtools** (spawn as `general:chrome-devtools`, safety `safe`, model: deepseek-v4-1-flash-1017): Browser diagnostics expert for frontend debugging, performance audits (LCP), memory leak analysis, and a11y testing. Drives the session's default browser (Paseo's built-in inside Paseo, Chrome DevTools otherwise) and loads the matching skills.
- **storybook-docs-format** (spawn as `general:storybook-docs-format`, safety `neutral`, model: deepseek-v4-1-flash-1017): Use this agent when: - User needs to create or update Storybook stories for any UI component - User wants to document component variants, props, or interactions - User has existing stories with inconsistent formatting or outdated patterns - User wants to generate autodocs for a shadcn/ui component

## Translation warnings

- [mcp] omitted disabled server 'XcodeBuildMCP'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cupertino'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'bigquery'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cloud-run'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cloud-logging'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cloud-monitoring'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cloud-sql'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cloud-storage'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cloud-cli'; add it to mcp.json if the translated agents need it
- chrome-devtools.md: permission 'webfetch' has no per-agent Vibe equivalent; dropped
- chrome-devtools.md: references MCP server(s) chrome-devtools; spawned Vibe subagents have no MCP or connector tools, so the main agent must gather those facts and pass them in the delegation message
- storybook-docs_format.md: unresolved agent reference @storybook/react-vite
- storybook-docs_format.md: unresolved agent reference @storybook/nextjs
- storybook-docs_format.md: unresolved agent reference @ianvs/prettier-plugin-sort-imports
- storybook-docs_format.md: unresolved agent reference @storybook/test
- storybook-docs_format.md: unresolved agent reference @storybook/addon-a11y
- storybook-docs_format.md: unresolved agent reference @storybook/react
- storybook-docs_format.md: unresolved agent reference @storybook/test
- storybook-docs_format.md: unresolved agent reference @storybook/test
- storybook-docs_format.md: unresolved agent reference @ianvs/prettier-plugin-sort-imports
- storybook-docs_format.md: Vibe cannot enforce the source resource restrictions for 'write_file'; each use requires approval
- storybook-docs_format.md: Vibe cannot enforce the source resource restrictions for 'edit'; each use requires approval
- storybook-docs_format.md: permission 'lsp' has no per-agent Vibe equivalent; dropped
- storybook-docs_format.md: description is 2371 characters; truncated to fit the Vibe agent profile (max 300)
- storybook-docs_format.md: references MCP server(s) chrome-devtools, shadcn; spawned Vibe subagents have no MCP or connector tools, so the main agent must gather those facts and pass them in the delegation message
- Command 'ports-plan' skipped: unknown agent "build". Available agents: chrome-devtools, storybook-docs-format.
