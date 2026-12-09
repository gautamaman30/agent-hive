---
name: linearizability
description: "Use when concurrent readers and writers promise the behavior of a single sequential object."
---

# Linearizability

## Procedure

### When to use

Use when concurrent readers and writers promise the behavior of a single sequential object.

### Steps

1. Identify the instant each operation takes effect and specify behavior for overlapping calls.

2. Write a sequential specification including empty and failed operations.

3. Log invocation and response times and search valid orderings that respect nonoverlap.

### Common pitfalls

- Completion order alone can misclassify overlapping calls. Allow either order within their intervals.

- A protected write can still expose partial state through an unlocked reader. Include every read path in the history.

## Verification

- Replay short concurrent histories against a sequential reference.

- Force two competing pops on a one-item queue. Exactly one may return the item.
