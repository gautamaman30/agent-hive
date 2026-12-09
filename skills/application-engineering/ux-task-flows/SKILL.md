---
name: ux-task-flows
description: "Use when creating or changing a user journey that crosses screens, decisions, or asynchronous states."
---

# UX task flows

## Procedure

### When to use

Use when creating or changing a user journey that crosses screens, decisions, or asynchronous states.

### Steps

1. Name the user, starting state, primary goal, and observable completion condition. Map the shortest valid path with realistic content.

2. Map pending, empty, validation, failure, and return paths. Specify the next action, saved input, and visible status for each state.

3. Prototype the flow using existing controls and user-facing terms. Keep a primary action visible and put recovery instructions beside the affected input.

### Common pitfalls

- A success-only mockup hides dead ends. Give each blocked state a specific recovery action and preserve valid input during retry.

- A visually correct prototype can lose focus between views. Move focus to the new heading or first invalid control when appropriate and announce asynchronous status.

## Verification

- Ask a representative user to complete the primary flow and one seeded error or empty state. Record completion and where they needed help.

- Repeat with keyboard only and a narrow viewport. Check focus order and visibility, error announcements, readable copy, and access to the primary action.
