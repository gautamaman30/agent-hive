---
name: objective-design
description: "Use when a training metric could reward behavior that reduces deployment utility."
---

# Objective design

## Procedure

### When to use

Use when a training metric could reward behavior that reduces deployment utility.

### Steps

1. Map the deployment decision to a measurable target. Identify what optimizing the surrogate can reward accidentally.

2. Name the decision maker, action, outcome horizon, and relative cost of each error.

3. Translate those costs into labels and loss weights and keep a separate deployment-level metric.

### Common pitfalls

- A convenient proxy may leak a post-decision event. Audit when each label and feature becomes available.

- Aggregate loss can hide rare costly failures. Report utility by decision cost and affected group.

## Verification

- Compare a trivial baseline and inspect examples where loss improves but task utility falls.

- Construct two predictions with similar loss but different consequences and check the evaluation ranks them as intended.
