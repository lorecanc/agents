---
name: web-audit
description: Run an isolated, evidence-based browser audit in the session's
  default browser (Paseo inside Paseo, Chrome DevTools otherwise) and return a
  diagnostic report.
user-invocable: true
disable-model-invocation: true
---

Use `agents.list_configs` and spawn `config_name` `general:chrome-devtools` with a child `name` and the brief as its `message`. Wait for its report. The text after the skill invocation is $request.

Audit the following URL, component, or issue in the session's default browser:

$request

---

Before inspecting, identify:

1. URL or component under analysis: which page or element is involved?
2. Observed symptom: what is the user seeing that is wrong?
3. Problem domain: is this a performance issue (LCP/CWV), accessibility, memory leak, or interactive behavior?
4. Initial hypothesis: what is the likely cause?
5. Expected output: what must the final response contain?

Then follow the browser workflow:

- Load the `paseo-browser` skill to pick the session's default browser, then load the skill that matches the problem domain from the agent's skill table.
- Gather relevant evidence with the selected browser's tools: snapshots, screenshots, traces, console messages, and network logs. Report which browser you used; checks the Paseo browser cannot perform (traces, heap, Lighthouse) stay Chrome DevTools or are marked unverified.
- Explain the findings, likely root cause, and concrete recommended fix.
- Be explicit about uncertainty or evidence you could not collect.

Do not modify files. Return only the diagnosis and recommended fixes.
