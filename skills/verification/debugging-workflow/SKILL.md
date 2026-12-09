---
name: debugging-workflow
description: "Use when a defect has a visible symptom but the first incorrect decision or state transition is unclear."
---

# Debugging workflow

## Procedure

### When to use

Use when a defect has a visible symptom but the first incorrect decision or state transition is unclear.

### Steps

1. Record expected and observed behavior, the triggering input, and the smallest environment where the symptom repeats.

2. Reproduce from a clean state and instrument the boundaries that can distinguish competing causes. Change one condition at a time.

3. Correct the earliest identified cause with a focused change and retain a stable regression check at an appropriate public boundary.

### Common pitfalls

- A plausible stack frame can be downstream of the cause. Trace the earliest divergent value or effect.

- Adjusting fixtures until a test passes can hide the original problem. Keep the original reproducer while simplifying it.

## Verification

- Run the reproducer before and after the change and confirm the check fails for the original cause.

- Run an adjacent successful case and one boundary case to confirm the fix preserves neighboring behavior.
