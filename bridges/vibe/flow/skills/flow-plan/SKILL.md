---
name: flow-plan
description: "Flow: plan a change in read-only mode; once you approve the plan,
  flow-build implements it"
user-invocable: true
disable-model-invocation: true
---

When the current agent is `flow-plan`, follow its profile instructions directly. Otherwise load the workflow `flow:workflow-plan` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent flow-plan` or start with `vibe --agent flow-plan`. The text after the skill invocation is $request.

Plan this change: $request

Reuse the branch, base commit and pre-existing changes already found by flow-build. Read current Git state when it matters to the plan.

Guidance:
- You are in plan mode: read, explore and ask, but do not modify the codebase.
- If the conversation already holds context from flow-build, reuse it instead of exploring again.
- Write the plan to `.opencode/plans/<slug>.md`, then ask for approval with `flow_plan_exit`.
