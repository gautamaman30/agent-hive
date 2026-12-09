---
name: consensus
description: "Use when multiple replicas must agree on a single durable sequence despite node failures."
---

# Consensus

## Procedure

### When to use

Use when multiple replicas must agree on a single durable sequence despite node failures.

### Steps

1. Specify election, replication, and commit rules separately; identify where durable ordering is required.

2. Specify the failure model, quorum intersection rule, and which term and vote records survive restart.

3. Distinguish accepted entries from committed entries and expose results only after the protocol's commit condition.

### Common pitfalls

- Majority contact alone does not establish log freshness. Apply the protocol's election eligibility rules.

- Changing membership can create disjoint quorums. Use the protocol's safe reconfiguration sequence.

## Verification

- Partition a minority and verify it cannot acknowledge conflicting committed values.

- Partition a former leader, elect a successor, heal the split, and compare committed prefixes on all replicas.
