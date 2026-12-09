---
name: accessible-dialogs
description: "Use when a dialog with modal behavior temporarily takes control of user interaction."
---

# Accessible dialogs

## Procedure

### When to use

Use when a dialog with modal behavior temporarily takes control of user interaction.

### Steps

1. Give the dialog an accessible name and move focus to a meaningful control or heading on open.

2. Keep keyboard focus inside the modal, make background content inert, and provide discoverable dismissal.

3. On close restore focus to the invoker or a logical successor when the invoker is removed.

### Common pitfalls

- A focus loop with no visible exit can trap the user. Implement dismissal according to the task contract.

- Opening a modal on expensive asynchronous content can leave focus outside it. Place initial focus on available content.

## Verification

- Tab and reverse tab through every control, dismiss with keyboard, and check focus restoration.

- Open at narrow width and zoom. Verify name announcement, scroll access, and access to errors and dismissal.
