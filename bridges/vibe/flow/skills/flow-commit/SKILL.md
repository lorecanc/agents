---
name: flow-commit
description: "Flow: commit the current work safely (explicit files, conventional
  message, no push)"
user-invocable: true
disable-model-invocation: true
---

When the current agent is `flow-build`, follow its profile instructions directly. Otherwise load the workflow `flow:workflow-build` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent flow-build` or start with `vibe --agent flow-build`. The text after the skill invocation is $request.

Commit the current work. $request

Load `flow-commit` and follow it.
