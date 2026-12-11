---
name: backlog-bootstrap
description: First-time Backlog.md setup in a repository without a board. Checks
  and installs the CLI, runs backlog init, sweeps the codebase with parallel
  read-only explorer subagents for open items (TODO markers, dead code,
  unfinished features, open items in docs, skipped tests), and populates rich
  tasks. Load when the repository has no backlog/ and open work must be
  recorded.
---

# Backlog bootstrap

The repository has no Backlog.md board (no `backlog/` or `.backlog/` directory, no `backlog.config.yml`), so its open work lives scattered in TODO comments and half-finished corners. This one-time pass initializes the board and populates it from what the code actually says. Run it when open work must be recorded (unfinished scope at the end of a session, findings you cannot fix now) or when the user asks to put the project in order. Afterwards the steady-state rules live in the `backlog-md` skill.

## 1. CLI and init

- Check `command -v backlog`; if absent, `npx backlog.md <command>` works without installing anything. A global install (`npm i -g backlog.md`) modifies the user's system: ask before running it and prefer `npx` when the user does not answer.
- `backlog init "<project name>" --defaults` creates the board with default settings and writes a short managed workflow block into `AGENTS.md`, preserving its existing content. Always pass `--defaults` from an agent shell: without an interactive terminal the command aborts asking for setup choices. The block reaches `CLAUDE.md` only when you pass `--agent-instructions agents,claude` (the list replaces the default, so keep `agents` in it). Mention the files the init touched in your report: they are part of the change.
- Run the sweep before creating any task, so the first board already reflects reality instead of just this session's leftovers.

## 2. Sweep the code for open work

Launch your pack's read-only explorer subagents in parallel, one per bounded area or question. When you cannot delegate (no explorer subagent in your toolset), run the sweep yourself, area by area; prefer the codebase-memory graph when the project is indexed. Ask each for conclusions, not file dumps:

- Every `TODO`, `FIXME`, `XXX`, `HACK` marker with enough context to tell open work from stale noise, with `file:line`.
- Commented-out code and certainly dead paths left behind by unfinished work.
- Stubs and features that pretend to work: silent fallbacks, empty handlers, `console.log` left in place.
- Workarounds that hide a constraint instead of fixing the cause (a comment saying "for now", a special case that should not exist).
- Open items recorded in prose: design docs, handoff notes, reports with status tables, launch checklists.
- Skipped, ignored or permanently-failing tests, and obvious bug workarounds in test code.

## 3. Consolidate into tasks

- Deduplicate the raw list: many markers name the same underlying problem.
- Group what belongs together (same root cause, same file or same decision) into one task; keep what is independent apart.
- Create each task through the CLI with the `backlog-md` quality bar: title naming the action, description with problem and `file:line` evidence, rationale for why it matters, constraints and approach when visible, verifiable acceptance criteria, labels for the area, and the provenance (which doc or which sweep found it).
- Set dependencies only where the order is genuinely constrained.
- Do not invent work: a marker with no live meaning behind it gets archived with a note, not a task.

## 4. Report

Summarize what the board now holds: how many tasks, the main groups, which areas of the code they come from, and what you deliberately left out. List the files the init touched (`backlog/`, `AGENTS.md`, `CLAUDE.md`). Suggest committing the board once the user has glanced at it.
