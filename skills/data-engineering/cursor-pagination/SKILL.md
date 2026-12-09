---
name: cursor-pagination
description: "Use when clients page a changing result set by continuing after a previously seen row."
---

# Cursor pagination

## Procedure

### When to use

Use when clients page a changing result set by continuing after a previously seen row.

### Steps

1. Define a stable total order with a unique tiebreaker and bind cursor interpretation to filters.

2. Encode all sort components, direction, and filter identity in the cursor.

3. Build an exclusive lexicographic continuation predicate that matches the sort direction and null ordering.

### Common pitfalls

- A timestamp alone skips equal-time rows. Add a unique immutable tie breaker.

- A mutable sort field can move a row across pages. Define snapshot or live-view guarantees explicitly.

## Verification

- Page across duplicate sort keys and inserts between requests.

- Collect all pages from a fixed snapshot with equal sort keys and compare their concatenation to one sorted query.
