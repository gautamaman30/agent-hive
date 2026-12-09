---
name: atomic-files
description: "Use when replacing a persisted snapshot while another process may open it or the writer may crash."
---

# Atomic files

## Procedure

### When to use

Use when replacing a persisted snapshot while another process may open it or the writer may crash.

### Steps

1. Stage writes in the destination filesystem and atomically replace the target. Determine whether crash durability requires sync of file and directory.

2. Create an exclusive temporary file beside the target, finish writing its bytes, and check write and close errors.

3. If power-loss durability is required, sync the staged data before rename and the parent directory afterward on a supporting filesystem.

### Common pitfalls

- A temp directory on a different mount breaks atomic rename. Allocate the staging path in the target directory.

- Truncating the destination exposes partial data. Keep the old name intact until the replacement is ready and clean up abandoned staging files.

## Verification

- Interrupt before and after replacement and verify readers see a complete record.

- Loop a reader through replacement of two differently sized payloads. Each read must equal one whole payload, including after an injected staging error.
