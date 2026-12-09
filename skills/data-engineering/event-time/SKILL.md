---
name: event-time
description: "Use when out-of-order events must count toward the windows in which they occurred."
---

# Event time

## Procedure

### When to use

Use when out-of-order events must count toward the windows in which they occurred.

### Steps

1. Separate event time from processing time and define watermark progression and late-record handling.

2. Choose an event timestamp and define the exact inclusion boundaries of each window.

3. Compute watermarks per input and plan how idle partitions, corrections, and late arrivals affect closure.

### Common pitfalls

- Advancing to the fastest partition discards slower events. Coordinate progress across active partitions.

- Unbounded lateness retains windows forever. Set a retention bound and expose rejected or revised counts.

## Verification

- Shuffle input and delay records across a window boundary.

- Compare shuffled arrivals with an event-time-sorted reference, including an event exactly at window end.
