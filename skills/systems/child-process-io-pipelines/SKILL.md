---
name: child-process-io-pipelines
description: "Use when subprocesses exchange streamed data through stdin, stdout, and stderr."
---

# Child process io pipelines

## Procedure

### When to use

Use when subprocesses exchange streamed data through stdin, stdout, and stderr.

### Steps

1. Map each pipe to its producer and consumer. Give one owner responsibility for closing the writable end so a reader waiting for EOF can finish.

2. Attach stdout and stderr readers before feeding input. Forward bytes with backpressure and close stdin after the last successful write.

3. Observe stream errors and process exits together. When a consumer exits early, stop the producer, release open endpoints, and join every child.

4. Define which exit status represents failure. Keep diagnostics separate from payload bytes and bound the retained diagnostic tail.

### Common pitfalls

- Waiting for exit before draining stderr can deadlock when the child fills its pipe.

- A successful final consumer can hide an upstream failure. Capture every stage status and distinguish intentional early close from lost output.

## Verification

- Use a child that emits more than pipe capacity on both outputs before reading to EOF. Compare payload bytes and require bounded completion.

- Exit a consumer mid-transfer and cancel while the producer waits to write. Verify failure reporting, closed descriptors, and absence of surviving children.
