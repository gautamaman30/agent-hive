---
name: web-rendering-performance
description: "Use when a browser interaction stutters or renders slowly on realistic content or hardware."
---

# Web rendering performance

## Procedure

### When to use

Use when a browser interaction stutters or renders slowly on realistic content or hardware.

### Steps

1. Record an interaction trace and identify where time goes across JavaScript, layout, paint, and network.

2. Make one targeted change such as batching DOM reads before writes, reducing render scope, or deferring offscreen work.

3. Compare realistic input sizes and use explicit device, cache, and throttling settings for reproducibility.

### Common pitfalls

- An isolated microbenchmark can miss dropped frames. Measure the user interaction and check visual output.

- Deferring an essential update can improve a timing metric while making the UI feel worse. Track the first visible response and final completion.

## Verification

- Replay the interaction on a representative slower device and compare frame and task timings.

- Check keyboard focus, scroll position, and visual state after the optimization.
