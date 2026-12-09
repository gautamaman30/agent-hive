---
name: load-shedding
description: "Use when growing queues threaten latency or leave too little capacity to finish admitted work."
---

# Load shedding

## Procedure

### When to use

Use when growing queues threaten latency or leave too little capacity to finish admitted work.

### Steps

1. Bound admitted work using a measurable capacity signal and reserve resources for already accepted requests.

2. Measure an overload signal close to the bottleneck and set an admission threshold below collapse.

3. Reject excess work early with bounded retry guidance and apply separate limits for expensive classes.

### Common pitfalls

- Queuing every arrival turns overload into timeouts. Bound queue age as well as queue length.

- Treating health probes as normal expensive requests can trigger cascading removals. Reserve minimal probe capacity.

## Verification

- Overload the service, then lower demand and measure recovery and tail latency.

- Increase offered load beyond capacity and track completed useful work, rejected work, and time to recover.
