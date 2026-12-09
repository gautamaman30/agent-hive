---
name: always-on-agent-controls
description: "Use when a scheduled or event-driven agent operates unattended across multiple runs or can call tools with side effects."
---

# Always-on agent controls

## Procedure

### When to use

Use when a scheduled or event-driven agent operates unattended across multiple runs or can call tools with side effects.

### Steps

1. Persist each event identity with a canonical input digest and claim processing atomically. Store operation keys and checkpoint receipts so interruptions and duplicate deliveries converge on one outcome.

2. Give the runner narrowly scoped identities and enforce per-action resource allowlists before dispatch. Park actions requiring approval, then revalidate scope on resume. [Claude Agent SDK permissions](https://code.claude.com/docs/en/agent-sdk/permissions)

3. Reserve time, tokens, calls, and estimated spend before dispatch and reconcile actual usage. Expose remaining headroom and persist a terminal or deferred state at exhaustion.

4. Propagate event, run, and operation IDs through delivery, policy decisions, and outcomes. Record redacted spans for attempts and receipts, and keep metric labels bounded. [OpenAI tracing](https://developers.openai.com/api/docs/guides/agents-api/tracing)

### Common pitfalls

- A run-local counter resets on resume and concurrent runs can overspend. Persist reservations at the budget scope and keep them across retries.

- An event key alone can suppress conflicting input or mask an uncertain side effect. Check the digest and reconcile the receipt before retrying.

## Verification

- Interrupt after remote success but before saving the receipt, then redeliver concurrently. Assert one external effect and reject the same key with changed input.

- Exhaust a budget and request an out-of-scope tool operation in separate runs. Assert zero disallowed dispatches and trace each event through its policy decision to its final outcome.
