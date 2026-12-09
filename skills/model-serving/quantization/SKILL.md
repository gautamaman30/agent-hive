---
name: quantization
description: "Use when reducing weight or activation precision to meet device memory or latency limits."
---

# Quantization

## Procedure

### When to use

Use when reducing weight or activation precision to meet device memory or latency limits.

### Steps

1. Choose granularity, calibration data, and acceptable numerical error for the target hardware.

2. Collect calibration activations on representative inputs and choose per-tensor or per-channel scales.

3. Measure saturation, clipping, memory, and kernel support on the actual execution device.

### Common pitfalls

- A small weight file can still run with expensive dequantization. Profile the dispatched kernels.

- Outlier channels distort shared scales. Inspect error per channel and retain extra precision where justified.

## Verification

- Compare task quality and memory and latency on representative inputs against full precision.

- Compare output quality for rare inputs and measure peak resident memory during inference as well as file size.
