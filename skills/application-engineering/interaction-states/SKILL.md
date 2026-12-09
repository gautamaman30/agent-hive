---
name: interaction-states
description: "Use when specifying or implementing a component whose behavior changes with input method or application state."
---

# Interaction states

## Procedure

### When to use

Use when specifying or implementing a component whose behavior changes with input method or application state.

### Steps

1. List reachable states for the component, including default, hover, focus, pressed, selected, unavailable, pending, and error where applicable. For each transition name the input, visual cue, semantic state, focus destination, and allowed action.

2. Define which states can overlap and which affordance takes priority. Use native control behavior where available, distinguish transient press from persistent selection, and specify a touch-accessible way to reach every action.

3. Define pending, failure, and recovery for asynchronous actions. Keep an appropriate focus target, expose meaningful status, and block duplicate activation while the original action is pending.

### Common pitfalls

- Hover-only controls hide actions from touch and keyboard users. Make the action persistently available or reveal it through a discoverable accessible control.

- Visual disabled or selected styles can drift from behavior. Derive styling, semantics, and event handling from the same state.

## Verification

- Tab through the component, activate it with its expected keys, then repeat on a touch device. Check focus visibility, action discoverability, and equivalent outcomes across inputs.

- Exercise combined states such as focused and selected, pending after activation, and error after retry. Assert the visual cue, accessible state, focus target, and recorded action count.
