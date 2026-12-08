---
name: kv-cache
description: "Use for tasks involving kv cache, attention cache, prefix cache."
---

# Kv cache

## Procedure

Estimate cache size from layers, KV heads, sequence length, dtype, and active sequences. Include prefix ownership and eviction rules.

## Verification

Compare incremental logits with uncached decoding at several positions.
