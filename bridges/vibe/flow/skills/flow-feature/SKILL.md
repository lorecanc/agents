---
name: flow-feature
description: "Flow: implement a feature (explore → build → verify → review)"
user-invocable: true
disable-model-invocation: true
---

When the current agent is `flow-build`, follow its profile instructions directly. Otherwise load the workflow `flow:workflow-build` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent flow-build` or start with `vibe --agent flow-build`. The text after the skill invocation is $request.

Feature request: $request

Before editing in a Git repository, record the base commit (if present) and existing changes with `git status --short --untracked-files=all`. Pass the relevant baseline to review.

Guidance:
- Scale the process to the size of the feature. Explore in parallel only if it spans several areas.
- Search for existing helpers and components before writing new ones.
- Add or update tests for the new behavior. Exercise web UI through the visual loop and native UI with the platform workflow.
- Apply the Review gate in `flow-build` to the risks introduced by this feature.
- Do not commit unless asked.
