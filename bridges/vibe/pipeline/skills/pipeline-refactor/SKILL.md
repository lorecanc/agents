---
name: pipeline-refactor
description: Behavior-preserving refactor
user-invocable: true
disable-model-invocation: true
---

When the current agent is `pipeline-orchestrator`, follow its profile instructions directly. Otherwise load the workflow `pipeline:workflow-orchestrator` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent pipeline-orchestrator` or start with `vibe --agent pipeline-orchestrator`. The text after the skill invocation is $request.

Request (refactor): $request

## Preset
- Type is `refactor`. Use the Refactor Lane: explorer, planner, refactorer, tester, code reviewer.
- Behavior must be preserved exactly. The tester must show that the relevant tests pass before and after; if there is no meaningful coverage of the code being changed, say so and report the risk instead of assuming safety.
- No new features, no speculative abstractions.
