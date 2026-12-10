---
name: pipeline-ops
description: Operational diagnostics and runtime checks, no code changes
user-invocable: true
disable-model-invocation: true
---

When the current agent is `pipeline-orchestrator`, follow its profile instructions directly. Otherwise load the workflow `pipeline:workflow-orchestrator` with `skill.read` and apply it in the current main agent. To use the profile's tool restrictions, select `/agent pipeline-orchestrator` or start with `vibe --agent pipeline-orchestrator`. The text after the skill invocation is $request.

Task (operations): $request

## Preset
- Type is `ops`. Use the Ops Lane with `@pipeline-ops` in diagnostic mode: logs, infrastructure state, running services, runtime behavior.
- Ops never deploys or deletes, and it reports `UNVERIFIED` with a cause when a check cannot be completed (missing credentials, service down, port in use).
- If ops finds a code defect, report it and propose the fix lane (`/pipeline-bug`); do not fix it inside this command.
