---
name: session-continuity
description: "Use when an interrupted conversation must resume on the same provider and project with its prior tool context."
---

# Session continuity

## Procedure

### When to use

Use when an interrupted conversation must resume on the same provider and project with its prior tool context.

### Steps

1. Bind provider, session ID, project root, and run identity. Persist the session before subsequent tool rounds.

2. Store the provider thread identifier, run ID, canonical project identity, and pending step in a persistent checkpoint.

3. Look up the requested run explicitly, revalidate its bindings, and resume only the recorded provider session.

### Common pitfalls

- A latest-session lookup can attach to a sibling run. Index by run identity and fail clearly on a mismatched project.

- An in-memory checkpointer loses the binding at process exit. Persist before allowing the next round to depend on it.

## Verification

- Resume after a process restart and verify the intended context and provider are reused.

- Pause two runs in one project at different steps. Resume A after restart and inspect its provider, thread, and pending step while B's checkpoint stays intact. [LangGraph persistence](https://docs.langchain.com/oss/python/langgraph/persistence)
