---
name: responsive-visual-design
description: "Use when the same interface must remain understandable and usable across widths, content lengths, and zoom levels."
---

# Responsive visual design

## Procedure

### When to use

Use when the same interface must remain understandable and usable across widths, content lengths, and zoom levels.

### Steps

1. Rank content and actions by user importance. Specify typography, spacing, and colors through existing design tokens.

2. Start with normal document flow and a narrow layout. Add grid or flex rules and breakpoints where real content stops fitting.

3. Use flexible media, wrapping, and stable space for supporting content. Keep reading and focus order aligned with the visual hierarchy.

### Common pitfalls

- Fixed widths can clip translated labels and zoomed text. Use realistic long content and allow wrapping or reflow.

- An absolute-positioned primary action can hide fields or feedback on short screens. Verify reachability while the keyboard or bottom panel is open.

## Verification

- Review the primary flow at narrow and wide widths and at text zoom. Check emphasis, contrast, meaningful reading order, and horizontal overflow.

- Exercise empty and error states with long labels. Tab through controls at each layout and confirm the focused element stays visible.
