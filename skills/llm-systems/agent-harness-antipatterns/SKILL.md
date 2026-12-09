---
name: agent-harness-antipatterns
description: "Use when changes to the agent scaffold increase failures, duplicate work, or cost on a known workload."
---

# Agent harness anti-patterns

## Procedure

### When to use

Use when changes to the agent scaffold increase failures, duplicate work, or cost on a known workload.

### Steps

1. For stale workarounds or rigid solve scripts, remove one constraint and retain outcome checks. Compare task completion and failure categories on identical fixtures.

2. For forced delegation or overlapping tools, offer delegation and consolidate redundant interfaces within the same permission boundary. Measure duplicate lookups, tool calls, and cost per successful task.

3. For hidden budgets or unbounded retries, expose actual headroom and enforce explicit stop conditions. Measure timeout rate, capped spend, and whether the agent leaves a usable checkpoint. [Anthropic harness guidance](https://claude.dev/blog/unhobbling-agent-harnesses/)

### Common pitfalls

- Changing the model and harness together confounds attribution. Pin model, inputs, and evaluation criteria while isolating one harness change.

- Prompt cleanup can remove required safety enforcement by mistake. Keep permission checks and output validation at the tool boundary.

## Verification

- Replay the same representative tasks before and after each change with fixed starting state. Compare repeated runs against acceptance thresholds for success, latency, and spend.

- Seed a timeout, a duplicate delivery, and a denied tool call. Verify visible stop reasons, deduplicated effects, and the denial trace while the successful fixture still completes.
