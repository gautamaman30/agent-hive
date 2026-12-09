---
name: mobile-lifecycle-state
description: "Use when an app must resume correctly after backgrounding, reconfiguration, or operating-system process termination."
---

# Mobile lifecycle state

## Procedure

### When to use

Use when an app must resume correctly after backgrounding, reconfiguration, or operating-system process termination.

### Steps

1. Classify view state, persisted drafts, and server-authoritative data. Keep sensitive values out of saved UI bundles.

2. Persist the minimum durable draft and route identifiers before the lifecycle can discard memory. Recreate volatile listeners and refresh stale server data on resume.

3. Bind asynchronous work to a lifecycle owner and ignore obsolete responses. Reconcile pending requests using stable operation identifiers.

### Common pitfalls

- Testing only rotation misses process death. Treat cold restoration as a distinct path with unavailable in-memory objects.

- Restarting requests on each foreground transition can duplicate effects. Resume from the recorded operation or check the authoritative state.

## Verification

- Open a detail view, edit an unsaved form, background and terminate the process. Verify the restored route, draft, and expected fresh data.

- Deliver an old response after reopening the view and confirm it cannot overwrite the new view state.
