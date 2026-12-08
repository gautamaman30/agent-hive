---
name: consensus
description: "Use for tasks involving consensus, raft, quorum."
---

# Consensus

## Procedure

Specify election, replication, and commit rules separately; identify where durable ordering is required.

## Verification

Partition a minority and verify it cannot acknowledge conflicting committed values.
