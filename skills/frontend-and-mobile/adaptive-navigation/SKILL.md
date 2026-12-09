---
name: adaptive-navigation
description: "Use when navigation must support the same destinations across compact and expanded layouts."
---

# Adaptive navigation

## Procedure

### When to use

Use when navigation must support the same destinations across compact and expanded layouts.

### Steps

1. List primary destinations, deep links, and expected back behavior for each. Keep a stable destination identity when switching between tabs, a rail, and a menu.

2. Render the compact and expanded controls from the same route state. Give the current destination a visible cue and programmatic label.

3. Define how opening and closing navigation affects focus and scrolling. Preserve the destination and meaningful content state when the layout changes.

### Common pitfalls

- A width change can remount a route and discard edited input. Keep route ownership above layout-specific navigation controls.

- A collapsed menu can trap focus or conceal the active destination. Apply appropriate dialog behavior for overlays and restore focus on dismissal.

## Verification

- Start from a deep link at narrow width, navigate, go back, and rotate or resize. Confirm destination, scroll, and edited input follow the expected contract.

- Use keyboard and screen reader navigation on both layouts and verify current destination and menu dismissal are discoverable.
