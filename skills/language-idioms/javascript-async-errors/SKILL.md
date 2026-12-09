---
name: javascript-async-errors
description: "Use when JavaScript work can fail in a promise chain, timer, or parallel set of tasks."
---

# JavaScript async errors

## Procedure

### When to use

Use when JavaScript work can fail in a promise chain, timer, or parallel set of tasks.

### Steps

1. Trace the returned promise from each asynchronous operation to the caller responsible for its outcome.

2. Await or return that promise through each layer and keep error mapping at a boundary that can handle it.

3. Choose fail-fast or collect-all behavior deliberately for concurrent work and explicitly cancel remaining work when the API supports it.

### Common pitfalls

- A try block without an await can miss later rejection. Await where that block owns the failure.

- Fail-fast aggregation does not stop already running tasks. Observe or cancel outstanding work and protect durable effects.

## Verification

- Inject one failing branch after its peers start and confirm the promised error reaches the owning caller.

- Exercise cancellation or partial completion and confirm no unhandled rejection or duplicate effect remains.
