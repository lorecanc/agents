---
name: flow-simplify
description: "Flow: simplify the current change set without changing behavior"
user-invocable: true
disable-model-invocation: true
---

When the current agent is `flow-build`, follow its profile instructions directly. Otherwise load the workflow `flow:workflow-build` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent flow-build` or start with `vibe --agent flow-build`. The text after the skill invocation is $request.

Simplify the current changes. $request

Load `flow-simplify`. Inspect the full in-scope diff, including staged and untracked files.

Behavior must not change. Run the relevant tests before and after. Report the specific simplification and the evidence for preserved behavior.
