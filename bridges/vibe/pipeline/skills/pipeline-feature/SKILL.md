---
name: pipeline-feature
description: Implement a feature through the smallest effective lane
user-invocable: true
disable-model-invocation: true
---

When the current agent is `pipeline-orchestrator`, follow its profile instructions directly. Otherwise load the workflow `pipeline:workflow-orchestrator` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent pipeline-orchestrator` or start with `vibe --agent pipeline-orchestrator`. The text after the skill invocation is $request.

Request (feature): $request

## Preset
- Type is `feature`. Choose the smallest lane that can implement and verify the requested behavior. Include the observable result and any unresolved design decision in the handoff.
- Add the modifiers the content calls for: frontend, swift, kotlin, docs grounding, external research (when the task needs knowledge from outside the repository), security.
- Resolve implementation details from repository evidence. Ask the user when different plausible interpretations would change the requested outcome.
