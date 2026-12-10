---
name: composite-widget-keyboard-navigation
description: "Use when a toolbar, tab list, or other composite widget needs one keyboard entry point and predictable internal navigation."
---

# Composite widget keyboard navigation

## Procedure

### When to use

Use when a toolbar, tab list, or other composite widget needs one keyboard entry point and predictable internal navigation.

### Steps

1. Choose the keyboard contract for the widget role. Record its orientation, whether focus wraps, and whether moving focus also selects an item.

2. Maintain one enabled entry point with tabindex="0". Give peers tabindex="-1" and move DOM focus and the entry point together on supported arrow keys.

3. If focus stays on a container, give each option a stable ID and update aria-activedescendant. Keep the active item rendered and scroll it into view.

4. When items change, retain focus by item identity. If the active item disappears, move to the next eligible neighbor or a documented fallback.

### Common pitfalls

- Consuming every key traps Tab or steals arrow keys from editable fields. Handle only keys owned by the widget.

- Rebuilding the list by index can move selection to a different item. Test insertion before the active item.

## Verification

- Tab in from the previous control, traverse with arrows in both directions, then Tab and Shift+Tab out. Check the focus indicator at each step.

- Remove the focused item, disable a neighbor, and empty the list. Inspect DOM focus, the accessibility tree, and selection after each update.
