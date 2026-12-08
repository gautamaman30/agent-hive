---
name: atomic-files
description: "Use for tasks involving atomic write, checkpoint, file persistence."
---

# Atomic files

## Procedure

Stage writes in the destination filesystem and atomically replace the target. Determine whether crash durability requires sync of file and directory.

## Verification

Interrupt before and after replacement and verify readers see a complete record.
