---
name: work-queues
description: "Use when many independent jobs share a fixed number of worker slots."
---

# Work queues

## Procedure

### When to use

Use when many independent jobs share a fixed number of worker slots.

### Steps

1. Separate total assignments from simultaneous execution slots. Claim each task once and persist its outcome before taking another.

2. Define queued, claimed, completed, and failed transitions and assign a stable job identity.

3. Claim atomically, cap active claims, and recover expired claims using a replay-safe handler.

### Common pitfalls

- Counting active workers as total work drops waiting jobs. Refill each free slot until the queue drains.

- Acknowledging before outcome persistence loses a job on crash. Commit the result before acknowledgement.

## Verification

- Schedule more tasks than slots and inject a failure mid-queue.

- Track peak active workers and reconcile submitted IDs with terminal outcomes after restarting a failed worker.
