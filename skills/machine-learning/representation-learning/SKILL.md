---
name: representation-learning
description: "Use when training embeddings whose geometry must preserve a task-specific notion of similarity."
---

# Representation learning

## Procedure

### When to use

Use when training embeddings whose geometry must preserve a task-specific notion of similarity.

### Steps

1. Specify positive and negative pair construction and normalize representations consistently.

2. Define positive relations and sample negatives from realistic confusers without duplicating positives.

3. Monitor embedding norms, per-dimension variation, and held-out nearest-neighbor quality.

### Common pitfalls

- False negatives penalize genuine matches. Filter known related entities during negative mining.

- A shortcut such as source watermark can dominate similarity. Hold out sources and inspect neighbor explanations.

## Verification

- Check nearest neighbors, embedding collapse, and downstream retrieval on held-out groups.

- Compare within-class and between-class distances and retrieve neighbors across a held-out source boundary.
