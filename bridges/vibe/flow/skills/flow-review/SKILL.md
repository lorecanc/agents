---
name: flow-review
description: "Flow: independent review of the current changes with risk-specific focus"
user-invocable: true
disable-model-invocation: true
---

When the current agent is `flow-build`, follow its profile instructions directly. Otherwise load the workflow `flow:workflow-build` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent flow-build` or start with `vibe --agent flow-build`. The text after the skill invocation is $request.

Review the current changes. Do not modify anything unless I ask. $request

Use the base the user named, or inspect the working tree and index against HEAD. Include in-scope untracked files from `git status --short --untracked-files=all`.

Delegate the review to `flow-review` with the intended behavior, base and in-scope files. Choose the focus from the change and the user's request. Launch independent lenses together when each addresses a distinct risk. Then merge their findings. Remove duplicates, drop anything you can refute by reading the code, and rank by severity. Show the merged list with `path:line`, scenario and fix, then ask whether to apply the fixes.
