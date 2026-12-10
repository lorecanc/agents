---
name: pipeline-research
description: Research only, no code changes (internal explorer in parallel with
  external researcher)
user-invocable: true
disable-model-invocation: true
---

When the current agent is `pipeline-orchestrator`, follow its profile instructions directly. Otherwise load the workflow `pipeline:workflow-orchestrator` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent pipeline-orchestrator` or start with `vibe --agent pipeline-orchestrator`. The text after the skill invocation is $request.

Question (research only): $request

## Preset
- Type is `research`. Use the Research Lane: launch `@pipeline-explorer` (what is in our repository) and `@pipeline-researcher` (what the outside world says) in the **same turn** when the question has both parts; drop the side that has nothing to answer. If the external question depends on an internal fact, run the explorer first.
- Write a self-contained question for the researcher; it does not see the explorer's output.
- Do not modify files, run HITL, or create commits. Compare the two reports and point out where they disagree.
