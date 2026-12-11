---
name: paseo-browser
description: Pick and drive the default browser for web checks. In Paseo
  (paseo_browser_* tools present in the toolset) use Paseo's built-in browser
  tabs; outside Paseo use the Chrome DevTools MCP. Load before opening any page
  for verification, screenshots, DOM or console inspection, or when browser
  tools are missing or unreachable.
---

# Default browser

One rule decides which browser a session uses, based on the tools actually available to you, not on the machine you happen to run on:

1. `paseo_browser_*` tools are present → you are inside Paseo: the default browser is **Paseo's built-in browser**. Use it first for every web check.
2. Otherwise `chrome-devtools_*` MCP tools are present → use **Chrome DevTools MCP**, and load the matching `chrome-devtools*` skill from `integrations`.
3. Neither → the browser is `UNVERIFIED`. Say so and fall back to text and functional checks; do not fake a visual verdict.

Never install or launch a third browser (Playwright, agent-browser, raw Chrome) just because your preferred one is unavailable: report the gap instead.

## Naming

Paseo's documentation calls the tools `browser_new_tab`, `browser_snapshot`, … In OpenCode the Paseo bridge registers them with a `paseo_` prefix, so the toolset you call is `paseo_browser_new_tab` and so on. In Claude Code inside Paseo they arrive as MCP tools named `mcp__paseo__browser_new_tab`; in Codex they arrive under that harness's MCP naming for the `paseo` server, and in Vibe as `mcp_paseo.browser_new_tab`. The prefix varies by harness, the `browser_*` suffix does not: match on the suffix. All spellings name the same tool; this skill uses the OpenCode spelling. Error codes such as `browser_no_host` and results such as the `browserId` keep their plain names everywhere.

## Paseo browser essentials

The Paseo desktop app hosts the tabs; you only see and control tabs in your own workspace.

- `paseo_browser_new_tab` returns the `browserId` every tab-scoped tool requires. With several hosts, pick one from `paseo_browser_list_hosts` or let the error name it (`browser_host_ambiguous`).
- `paseo_browser_snapshot` returns the page as an accessibility tree with element `ref`s. Pass a `ref` to `paseo_browser_click`, `paseo_browser_fill`, `paseo_browser_select`. Refs come from the latest snapshot of that tab and expire when the page changes: a `browser_stale_ref` error means take a new snapshot, not that the page is broken.
- `paseo_browser_screenshot` for the viewport (or `fullPage`); `paseo_browser_logs` for recent console messages and network entries; `paseo_browser_wait` to wait for text or a URL fragment; `paseo_browser_resize` to check a layout at phone or tablet dimensions; `paseo_browser_evaluate` for bounded JavaScript in the page.
- Only `http(s)` URLs: the browser rejects `file://`, so serve static files over localhost instead. File uploads must reference files inside your workspace.
- The tabs share the browser profile the user works in, cookies and logins included. That is what makes logged-in testing work; treat anything you read there (session state, personal data) as sensitive and never copy it into files or reports.
- Dialogs never block you: alerts are accepted, confirm/prompt/beforeunload are dismissed, and every handled dialog is reported in the tool result — mention it when it changed the page flow.
- Emulation, throttling, performance traces and heap snapshots do not exist on the Paseo browser: those stay Chrome DevTools territory. A check this browser cannot perform is reported unverified, never as a pass.

Errors `browser_disabled` and `browser_no_host` mean the feature is off on the host or no desktop app is connected. If `chrome-devtools_*` tools are available, continue there and say which browser you used; otherwise report the browser part `UNVERIFIED` with the error code.

## Tool mapping

| Chrome DevTools MCP | Paseo browser (OpenCode spelling) |
|---|---|
| `new_page` / `close_page` | `paseo_browser_new_tab` / `paseo_browser_close_tab` |
| `navigate_page` (`type: url` / `reload`) | `paseo_browser_navigate` / `paseo_browser_reload` |
| `take_snapshot` | `paseo_browser_snapshot` (refs replace uids) |
| `click`, `fill`, `hover`, `press_key` | `paseo_browser_click`, `paseo_browser_fill`, `paseo_browser_hover`, `paseo_browser_keypress` |
| `take_screenshot` | `paseo_browser_screenshot` |
| `list_console_messages` | `paseo_browser_logs` (console and network together) |
| `resize_page` | `paseo_browser_resize` |
| `evaluate_script` | `paseo_browser_evaluate` |
| `wait_for` | `paseo_browser_wait` |
| `list_pages` | `paseo_browser_list_tabs` |
| `upload_file` | `paseo_browser_upload` |
| `drag` | `paseo_browser_drag` |

## Cleanup

Close the tabs you opened with `paseo_browser_close_tab` and report the URL you verified. Leave the rest of the session's state as you found it.
