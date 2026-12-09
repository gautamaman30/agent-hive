---
name: hybrid-retrieval
description: "Use when semantic search misses exact names or lexical search misses equivalent wording."
---

# Hybrid retrieval

## Procedure

### When to use

Use when semantic search misses exact names or lexical search misses equivalent wording.

### Steps

1. Combine lexical and semantic candidates while preserving filter semantics. Tune fusion on judged relevant documents.

2. Retrieve candidates separately under identical access and corpus filters.

3. Fuse by calibrated scores or rank positions and tune weights on judged queries stratified by query type.

### Common pitfalls

- Raw scores from different models have incomparable scales. Normalize or use a rank-based fusion rule.

- Filtering only after a shallow top-k can eliminate all eligible results. Apply filters during both retrieval paths.

## Verification

- Compare exact identifier queries and paraphrases against each individual retriever.

- Inspect a rare identifier and a paraphrase and measure each candidate source's contribution to recall.
