---
name: reranking
description: "Use when relevant passages reach the candidate pool but appear too low for the final context budget."
---

# Reranking

## Procedure

### When to use

Use when relevant passages reach the candidate pool but appear too low for the final context budget.

### Steps

1. Define the candidate budget and score normalization; separate retrieval misses from ranking errors.

2. Freeze candidate IDs and obtain relevance judgments at the same passage granularity as scoring.

3. Score query-passage pairs in bounded batches and reserve space for sufficiently diverse evidence.

### Common pitfalls

- A reranker cannot recover an omitted passage. Measure candidate recall before tuning ranking.

- Truncating long passages may remove the only relevant sentence. Inspect the actual scored tokens.

## Verification

- Measure ranking quality on a fixed candidate set together with p95 latency.

- Compare top-k ordering against fixed relevance labels and report latency for the largest supported candidate pool.
