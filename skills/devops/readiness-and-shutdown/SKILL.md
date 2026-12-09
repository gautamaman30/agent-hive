---
name: readiness-and-shutdown
description: "Use when a supervised service may receive traffic before startup finishes or while stopping."
---

# Readiness and shutdown

## Procedure

### When to use

Use when a supervised service may receive traffic before startup finishes or while stopping.

### Steps

1. Define startup, readiness, and liveness using separate observations and justified response times.

2. Withdraw readiness before closing listeners, then finish in-flight work within a bounded grace period.

3. Release connections and checkpoint or return unfinished work according to the owning protocol.

### Common pitfalls

- Liveness checks against shared dependencies can cause widespread restarts. Keep them focused on process health.

- Closing listeners before routing converges can generate avoidable errors. Measure withdrawal and drain behavior together.

## Verification

- Start with a slow dependency and check no work is accepted until readiness while liveness continues.

- Send shutdown during an active request and verify new traffic stops, eligible work finishes, and exit honors the deadline.
