---
name: kv-cache
description: "Use when reusing attention keys and values across decode steps or matching prefixes."
---

# Kv cache

## Procedure

### When to use

Use when reusing attention keys and values across decode steps or matching prefixes.

### Steps

1. Estimate cache size from layers, KV heads, sequence length, dtype, and active sequences. Include prefix ownership and eviction rules.

2. Compute bytes per cached token for keys and values across layers and KV heads.

3. Track cache positions, masks, model revision, and ownership when sequences are reordered or evicted.

### Common pitfalls

- Sharing prefixes across different adapters can change logits. Include model and adapter identity in cache eligibility.

- Compacting a batch can attach the wrong cache slot. Remap by sequence identity after a request ends.

## Verification

- Compare incremental logits with uncached decoding at several positions.

- Interleave two sequences, evict one, and compare remaining token logits with full recomputation.
