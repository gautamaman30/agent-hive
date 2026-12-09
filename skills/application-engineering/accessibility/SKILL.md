---
name: accessibility
description: "Use when a flow must expose control meaning, state, and feedback to assistive technology."
---

# Accessibility

## Procedure

### When to use

Use when a flow must expose control meaning, state, and feedback to assistive technology.

### Steps

1. Use semantic controls, predictable focus, accessible names, and announced status changes.

2. Start with native controls and associate labels and descriptions with their inputs.

3. Map keyboard order to reading order and announce asynchronous status without stealing focus.

### Common pitfalls

- Placeholder text disappears during entry. Give the field a persistent accessible label.

- Color alone obscures errors. Pair the visual cue with text associated with the affected field.

## Verification

- Complete the workflow with keyboard navigation and inspect the accessibility tree.

- Submit an invalid value using the keyboard and check the field name and error are both discoverable.
