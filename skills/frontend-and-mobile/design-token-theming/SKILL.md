---
name: design-token-theming
description: "Use when UI components must share visual decisions across themes, products, or platforms."
---

# Design token theming

## Procedure

### When to use

Use when UI components must share visual decisions across themes, products, or platforms.

### Steps

1. Inventory repeated semantic roles such as surface, content, emphasis, and focus. Map them to primitive values per theme.

2. Expose stable names tied to purpose and migrate shared components before individual screens. Define fallbacks for tokens absent in older clients.

3. Document token pairings that must remain legible across states. Keep theme-specific resolution centralized.

### Common pitfalls

- Names based on literal colors encourage misuse during dark mode. Name tokens by purpose and test foreground and surface combinations.

- Overriding a primitive can unintentionally change many roles. Review affected semantic mappings before changing shared values.

## Verification

- Render representative components in each theme, including disabled, selected, error, and focused states, and check required contrast.

- Change a semantic mapping in a test theme and verify all intended consumers update without changing unrelated surfaces.
