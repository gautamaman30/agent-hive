---
name: deadlock-prevention
description: "Use for tasks involving deadlock, lock order, mutex."
---

# Deadlock prevention

## Procedure

Draw the wait-for graph and impose a consistent acquisition order. Avoid holding locks across unpredictable callbacks.

## Verification

Force opposing acquisition schedules and verify all threads drain.
