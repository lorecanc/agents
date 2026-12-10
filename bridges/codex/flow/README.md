# flow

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
codex plugin add flow@flow-local
```

## Permissions

Codex applies its sandbox and approval policy to the session, not to individual agents. OpenCode read-only and granular rules are documented in each agent's `developer_instructions` under `## Permissions`; Codex does not enforce them per agent, so review the session sandbox before running a translated workflow.

OpenCode tool names in prompts are translated where Codex has an equivalent (`todowrite` → `update_plan`). Prompts that rely on custom tools shipped by the pack start with a runtime note saying they are unavailable here and that the documented fallbacks apply. Commands became skills with `name` and `description` frontmatter; `$ARGUMENTS` stays literal because Codex does not expand it, and `!`substitutions`` became preformatted text that the operator must run manually.

## MCP setup

`mcp.json` is read by Codex only after the plugin is installed; running `codex` in this directory does not load a project-level MCP list. `npx` commands are fetched on first use; binary servers must already be available on `PATH`.

- `codebase-memory-mcp` — runs `codebase-memory-mcp`.
- `chrome-devtools` — runs `npx -y chrome-devtools-mcp@1.16.0 --headless --no-usage-statistics`.
- `XcodeBuildMCP` — runs `npx -y xcodebuildmcp@2.7.0 mcp`.
- `shadcn` — runs `npx -y shadcn@4.24.1 mcp`.
- `cupertino` — runs `cupertino serve`.
- `axiom` — runs `npx -y axiom-mcp@27.9.4`.
- `cwe-search` — runs `npx -y @cyanheads/mitre-cwe-mcp-server@0.3.0`.
- `bigquery` — remote endpoint `https://bigquery.googleapis.com/mcp`; check network and authentication access.
- `cloud-logging` — remote endpoint `https://logging.googleapis.com/mcp`; check network and authentication access.
- `cloud-monitoring` — remote endpoint `https://monitoring.googleapis.com/mcp`; check network and authentication access.

Environment values, `cwd` and headers are literal. Codex does not expand `{env:VAR}`, `${VAR}` or `$VAR` there; `${PLUGIN_ROOT}` and `${PLUGIN_DATA}` are the only placeholders it resolves. Codex never sends a custom `Authorization`, `Cookie` or `X-Api-Key` header, so the bridge drops them with a warning.

## Per-agent permissions (not enforced)

Codex applies sandbox and approval policy to the whole session. Per-command and per-tool rules from OpenCode are documented here and in each agent's `developer_instructions`; Codex does not enforce them per agent.

<details><summary>flow-build (9 rules)</summary>

- ask: `git push*`, `* publish*`, `docker push*`, `kubectl *`, `terraform *`, `gcloud *`, `aws *`, `rm -r*`
- deny: `sudo *`

</details>

<details><summary>flow-explore (3 rules)</summary>

- deny: `git push*`, `rm *`, `sudo *`

</details>

<details><summary>flow-ops (14 rules)</summary>

- ask: `* deploy*`, `* apply*`, `* delete*`, `* destroy*`, `* rollout*`, `* scale*`, `git push*`, `docker push*`, `ssh *`, `psql *`, `mysql *`, `rm *`
- deny: `printenv*`, `sudo *`

</details>

<details><summary>flow-plan (3 rules)</summary>

- deny: `git push*`, `rm *`, `sudo *`

</details>

<details><summary>flow-review (3 rules)</summary>

- deny: `git push*`, `rm *`, `sudo *`

</details>

## Agents

- **flow-build** (inherits the session model): Main engineering agent of the flow family. Understands the request, explores (in parallel when useful), implements, verifies with tests and the browser, gets an independent review for non-trivial changes, and reports briefly. Does the work itself; uses subagents only for parallel exploration, fresh-eyes review, external research and visual checks.
- **flow-explore** (gpt-6-luna, medium): Fast read-only codebase explorer for the flow family. Answers one narrow question (where is X, how does Y work, who calls Z, which tests cover W) with file:line conclusions, not file dumps. Designed to run several instances in parallel.
- **flow-eye** (gpt-6.1-terra, medium): Visual reviewer for the flow family. Captures a small batch of screenshots at the requested viewports or reads existing captures. Judges them against the brief and returns concrete fixes in text only. Needs an image-capable model. Does not edit files.
- **flow-ops** (gpt-6.1-terra, medium): Operational agent for the flow family. Inspects logs, services, containers and cloud resources, verifies a change at runtime (start the service, hit endpoints, read logs), and performs deploys only when the user explicitly asked. Does not edit repository files.
- **flow-plan** (inherits the session model): Plan mode of the flow family, in the same conversation as flow-build (Shift+Tab, /flow-plan, or flow-build calls flow_plan_enter). Read-only. Explores the codebase (flow-explore in parallel), researches when needed, asks the decisive questions, writes a concise plan to .opencode/plans/<slug>.md and asks the user to approve it with flow_plan_exit, which switches back to flow-build.
- **flow-research** (gpt-6-luna, medium): External research agent for the flow family. Looks up library documentation, API signatures, versions, migration guides, known issues, advisories and best practices on the web and returns sourced, version-aware findings. Does not edit files.
- **flow-review** (gpt-6.1-terra, medium): Read-only code reviewer for the flow family. Reviews the current change set with a given focus (correctness+security, or quality - reuse, duplication, complexity, consistency) and returns verified, ranked findings with file:line, a concrete failure scenario and a fix. Does not edit files.

## Translation warnings

- [mcp] emitted required server 'codebase-memory-mcp' although its permissions deny tools ('delete_project', 'ingest_traces', 'manage_adr'); the portable mcp.json cannot enforce these denies, so the deny is not enforceable and access is wider than the source agents
- [mcp] emitted required server 'chrome-devtools' although its permissions deny tools ('take_screenshot'); the portable mcp.json cannot enforce these denies, so the deny is not enforceable and access is wider than the source agents
- [mcp] 'chrome-devtools': dropped the {browser} argument; the Codex project runs the server with its own browser detection
- [mcp] disabled server 'XcodeBuildMCP' was emitted because translated agents require it
- [mcp] disabled server 'cupertino' was emitted because translated agents require it
- [mcp] disabled server 'bigquery' was emitted because translated agents require it
- [mcp] omitted disabled server 'cloud-run'; enable it in the source config if translated agents need it
- [mcp] disabled server 'cloud-logging' was emitted because translated agents require it
- [mcp] disabled server 'cloud-monitoring' was emitted because translated agents require it
- [mcp] omitted disabled server 'cloud-sql'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-storage'; enable it in the source config if translated agents need it
- [mcp] omitted disabled server 'cloud-cli'; enable it in the source config if translated agents need it
- flow-build.md: unresolved delegated agent 'general'
- flow-build.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- flow-explore.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- flow-eye.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- flow-ops.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- flow-plan.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- flow-research.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- flow-review.md: Codex does not apply per-agent permission restrictions; documented them in the developer_instructions Permissions section
- [commands] 'flow-bug': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-bug': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'flow-commit': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-commit': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'flow-design': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-design': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'flow-explain': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-explain': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'flow-feature': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-feature': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'flow-plan': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-plan': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'flow-review': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-review': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] 'flow-simplify': 'agent' has no portable skill equivalent; ignored
- [commands] 'flow-simplify': '$ARGUMENTS' stays literal; Codex skills do not expand command arguments
- [commands] exported 'flow-commit' as 'flow-commit-command' to avoid a name collision
- [commands] exported 'flow-simplify' as 'flow-simplify-command' to avoid a name collision
- [skills] exported the flow-plan agent prompt as flow-plan-agent to preserve other skills
- [skills] exported the flow-review agent prompt as flow-review-agent to preserve other skills
- [flow-eye.md] model assignment source: default
- [flow-ops.md] model assignment source: default

