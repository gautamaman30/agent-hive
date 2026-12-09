---
name: dead-code-removal
description: "Use when deleting a path that appears unused but may be invoked indirectly or by older clients."
---

# Dead code removal

## Procedure

### When to use

Use when deleting a path that appears unused but may be invoked indirectly or by older clients.

### Steps

1. Trace direct references, registrations, reflection, persisted jobs, and documented external entry points.

2. Establish reachability across supported configurations and versions before selecting the deletion boundary.

3. Remove the smallest proven-dead unit and clean up its private dependencies and configuration.

### Common pitfalls

- Static search misses string-based registrations. Inspect manifests, plugin discovery, and serialized handler names.

- Short observation windows miss scheduled work. Cover its full cycle or retain a deprecation path.

## Verification

- Start the application in supported configurations and exercise registration and scheduled dispatch.

- Compare public exports and check older supported records still resolve their handlers.
