---
name: backlog-md
description: Record and update open work on the project's Backlog.md board (a
  backlog/ or .backlog/ directory, CLI-managed tasks) instead of leaving TODOs
  scattered in the code. Load when the repository has a board and work is left
  unfinished, deferred or discovered, or when updating an existing task.
---

# Backlog.md

The project keeps open work as plain Markdown tasks in its board directory (`backlog/` by default, `.backlog/` or a path set in `backlog.config.yml`), managed by the `backlog` CLI. A task carries everything a later session needs to act: the problem with evidence, why it matters, what "done" means. A TODO comment carries none of that and rots in place.

Never edit `backlog/` Markdown files by hand: metadata, relationships and history stay consistent only through the CLI.

## Session start

If the repository's `AGENTS.md` has a Backlog.md block, follow it exactly: usually run `backlog instructions overview` once per conversation, then the detailed guide before each lifecycle action (`task-creation`, `task-execution`, `task-finalization`). Without that block, run `backlog instructions overview` once and follow it. Use `backlog <command> --help` before an unfamiliar command.

## When to create a task

- Work that will stay open: unfinished scope, a fix you deliberately defer, a blocker you route around. Never leave a TODO/FIXME comment for it — the task description carries the `file:line`.
- A decision you take now but that a future change should revisit (record the decision itself as done work only if the code already reflects it).
- A finding from review or exploration that is real but out of the current scope.
- A pre-existing scattered TODO/FIXME you meet in the code while working nearby: fix it if it is small, otherwise convert it into a task and remove the comment in the same change.

## Quality bar for every task

A title that names the action or the decision. A description that answers, in this order:

1. **Problem and evidence.** What is wrong or missing, with `file:line`, the observed symptom and, when applicable, how to reproduce it.
2. **Rationale.** Why it matters: the impact, the risk of leaving it, what it unblocks or what it blocks.
3. **Constraints and approach.** The invariants to respect, the callers that will change with it, a proposed approach when one is visible. Research the codebase when the answer is not already known.

Then acceptance criteria that a fresh session can verify mechanically (`backlog task create --ac`), dependencies on other tasks when the order is constrained, and labels that name the area. Always record the **provenance**: the doc, report or conversation section the item comes from, or the commit that introduced the issue. Quote it like `Source: docs/handoff/2026-07-28-x.md:57-62`.

One task stays small enough to fit a single session and one reviewable diff. When a task grows, split it and archive the absorbed one.

## When to update

- Move a task to `In Progress` when you start it and to `Done` only when its acceptance criteria actually pass.
- Append dated notes to the task (`--append-notes`, never plain `--notes`, which replaces the record) when you verify or re-check something, so the history of what was confirmed and when survives.
- When several tasks collapse into one, rewrite the surviving task's title, description and criteria to cover the group, then `backlog task archive` the absorbed ones (they stay readable and restorable).
- Archive cancelled or duplicate work instead of deleting it.

## Reporting

The `backlog/` files are normal repository files: include them in the change when the user commits, and never commit on your own initiative. In the final message, list the task IDs you created or updated, with one line each on what they record.
