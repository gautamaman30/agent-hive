---
name: time-series-modeling
description: "Use when a prediction has a forecast origin and an explicit future horizon."
---

# Time series modeling

## Procedure

### When to use

Use when a prediction has a forecast origin and an explicit future horizon.

### Steps

1. Align feature availability to forecast time and compare against seasonal and last-value baselines.

2. Construct features using only observations and revisions available at each origin.

3. Choose rolling splits that reflect deployment frequency and account for target windows crossing split boundaries.

### Common pitfalls

- A centered rolling feature uses future observations. Shift windows before aggregation.

- Evaluating only average horizon error can conceal distant-horizon failure. Break out each forecast horizon.

## Verification

- Backtest with rolling origins and report errors by horizon and regime.

- Replay a historical origin with later records hidden and reproduce the features available on that date.
