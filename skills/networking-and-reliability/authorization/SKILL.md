---
name: authorization
description: "Use when an API or resumed agent can act on tenant resources using delegated permissions."
---

# Authorization

## Procedure

### When to use

Use when an API or resumed agent can act on tenant resources using delegated permissions.

### Steps

1. Model actions on resources and enforce ownership at the service boundary, including secondary access paths.

2. Resolve identity, action, resource, and current grants at dispatch, including indirect and bulk operations.

3. Load pending calls from trusted storage. Bind approval to the exact tool, resource, and canonical arguments and reevaluate current scope on resume.

### Common pitfalls

- A saved approval can outlive revocation. Deny dispatch if the principal's current grant no longer covers the action.

- Hiding a tool in the UI leaves other entry points open. Enforce the decision in the service performing the effect.

## Verification

- Test a permission matrix across owners, roles, and tenants.

- Pause an approved write and revoke its grant before resume. Also attempt a substituted tenant resource. Inspect two denials, zero downstream writes, and unchanged resources. [OpenAI Agents SDK approval state](https://openai.github.io/openai-agents-python/human_in_the_loop/)
