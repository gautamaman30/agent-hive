---
name: structured-cancellation
description: "Use for tasks involving abortsignal, cancellation, interrupt."
---

# Structured cancellation

## Procedure

Give each operation a cancellation owner, propagate the reason through descendants, and join all cleanup before returning.

## Verification

Cancel during setup, blocked work, and teardown; verify no late side effects.
