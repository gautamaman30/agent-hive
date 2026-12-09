---
name: reinforcement-learning
description: "Use when actions change future observations and reward arrives after a sequence of choices."
---

# Reinforcement learning

## Procedure

### When to use

Use when actions change future observations and reward arrives after a sequence of choices.

### Steps

1. Define observations, actions, reward timing, termination, and discounting. Inspect reward shortcuts before tuning.

2. Specify environment reset, action limits, reward scale, and the information available at decision time.

3. Track returns, episode lengths, and termination reasons and evaluate on separate environment seeds.

### Common pitfalls

- Treating a time limit as true termination can bias bootstrapping. Preserve the distinction in trajectories.

- A shaped reward may favor stalling. Inspect complete episodes and compare actual task completion.

## Verification

- Evaluate separate seeds and compare against a simple policy with identical episode limits.

- Evaluate a simple fixed policy and the learned policy under identical time limits and inspect the highest-return failures.
