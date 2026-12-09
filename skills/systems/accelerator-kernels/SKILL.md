---
name: accelerator-kernels
description: "Use when a custom compute kernel must improve throughput while matching reference results."
---

# Accelerator kernels

## Procedure

### When to use

Use when a custom compute kernel must improve throughput while matching reference results.

### Steps

1. Estimate arithmetic intensity and transfer costs; organize accesses for neighboring threads and guard tail elements.

2. Map lanes to data addresses and estimate useful operations per byte transferred.

3. Choose tile and launch dimensions for the device limits and define behavior for incomplete tiles.

### Common pitfalls

- Divergent barriers can deadlock a workgroup. Keep barrier participation uniform while masking data accesses.

- Timing only asynchronous submission undercounts execution. Synchronize or use device events at measurement boundaries.

## Verification

- Compare with a CPU reference for uneven shapes and benchmark end-to-end transfers.

- Test a size smaller than a tile and one just above a multiple, comparing outputs and memory bounds.
