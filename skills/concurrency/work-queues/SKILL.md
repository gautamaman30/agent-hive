---
name: work-queues
description: "Use for tasks involving worker pool, task queue, concurrency limit."
---

# Work queues

## Procedure

Separate total assignments from simultaneous execution slots. Claim each task once and persist its outcome before taking another.

## Verification

Schedule more tasks than slots and inject a failure mid-queue.
