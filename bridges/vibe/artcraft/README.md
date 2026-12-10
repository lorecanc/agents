# artcraft

This directory is a generated **Vibe plugin** (Agent Plugins 1.0 with the `ai.mistral.vibe` extension) translated from the canonical OpenCode source agents. Source agents are unchanged.

> **Generated output.** Do not edit this directory directly. Change the pack's agents or `bridges/translation-config.json`, then regenerate with the manager.

## Install

Copy this directory (or let the manager install it) into one of the plugin roots:

- `~/.vibe/plugins/artcraft/` — user global: available in every session.
- `<project>/.vibe/plugins/artcraft/` — project scope: available when that trusted folder is open.

New sessions pick the plugin up automatically; a live session needs `/reload-plugins` (or `/reload`). `/plugins` lists it with its components.

To keep it installed but off, list `artcraft` in `disabled_plugins` (or `enabled_plugins`) in `config.toml`: the highest config layer that lists it decides, so a trusted project's `.vibe/config.toml` can turn on a plugin you turned off, and `disabled_plugins` wins within one layer.

## Source and configuration

Agent prompts come from the bridged pack. Translation roles, tiers, model overrides, prefix, and output options come from `bridges/translation-config.json`; MCP declarations are merged from the `opencode.json` of the pack and the packs it requires.

- `plugin.json` — Agent Plugins 1.0 manifest with the `ai.mistral.vibe` extension.
- `skills/` — pack skills plus the translated commands; each is a standard `SKILL.md` named `artcraft:<skill>` at runtime. User-invocable command skills appear in the slash menu.
- `ai.mistral.vibe/agents/` — one TOML per translated subagent, named `<plugin>:<agent>` at runtime.

All agents are also spawnable subagents, named `<plugin>:<agent>` at runtime: ask the model to delegate, or spawn them directly by name. Spawned subagents run with a reduced toolset — file access, session utilities, background processes and skills visible to their profile. Named children have no MCP or connector tools and cannot spawn children; a question they ask reaches the agent that spawned them, not you, so they answer it or ask you. The main agent gathers integration-derived facts and passes them in the delegation message.

### Model connection

Every agent follows the Vibe session's model by default: a tier model, a `modelMap` entry or an override pins `active_model` only when the translation config says so, and `inherit` restores the default. Vibe only accepts aliases defined in the `[[models]]` entries of its own configuration and refuses an agent file whose alias is unknown, so align any pinned tier model with the aliases of your Vibe installation. A `plugin.agent.invalid` diagnostic in the startup warnings names any refused agent file.

OpenCode tool names in prompts are rewritten where Vibe has an equivalent (`todowrite` → `todo`, `question` → `ask_user_question`, Task tool → `agents.spawn`, `read` → `read_file`, `write` → `write_file`). Prompts that rely on custom tools shipped by the pack start with a runtime note saying they are unavailable here and that the documented fallbacks apply. Commands were translated into user-invocable skills: their `$ARGUMENTS` placeholder became `$request`, and `!`substitutions`` became inline bash blocks.

## Agents

## Translation warnings

- [model-map] entry "opencode-go/deepseek-v4.1-flash" matches no source agent model
- [mcp] omitted disabled server 'anicraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'cadcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'craft-anything'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'deckcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'designcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'effectcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'figcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'filmcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'gridcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'lightcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'mailcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'materialcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'pdfcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'photocraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'solidcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'soundcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'texturecraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'vectorcraft'; add it to mcp.json if the translated agents need it
- [mcp] omitted disabled server 'wordcraft'; add it to mcp.json if the translated agents need it
