---
name: agent-delegation-handoffs
description: "Use when a coordinator delegates work and must validate and integrate another agent's result."
---

# Agent delegation handoffs

## Procedure

### When to use

Use when a coordinator delegates work and must validate and integrate another agent's result.

### Steps

1. Give each agent a bounded question, inputs and their revision, permitted tools and writes, expected deliverable, acceptance checks, and a stop condition. Assign one owner per writable artifact or isolate concurrent changes.

2. Require a return with an explicit status, findings, artifact references, check outcomes, assumptions, and unresolved work. Record the assignment ID and revision so the coordinator can relate the result to the correct inputs.

3. Check the handoff against the requested deliverable and verify decisive evidence independently before integration. Keep missing, stale, and blocked items open with an owner and a clear follow-up.

### Common pitfalls

- A fluent summary can omit a failed check or unsupported claim. Require evidence for each acceptance item and preserve explicit unknowns.

- Retrying a timed-out worker can produce duplicate writes or late results. Fence writable assignments and accept results only for the active attempt and revision.

## Verification

- Return an incomplete handoff with a success claim and missing evidence. Confirm the coordinator keeps the task open and identifies the exact missing check.

- Send a valid handoff, then deliver a duplicate and a result from an outdated revision. Check that integration happens once and stale work is visibly rejected.
