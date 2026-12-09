---
name: gitops-sync-order
description: "Use when declarative deployment must wait for resources, controllers, or migration jobs to become ready."
---

# GitOps sync order

## Procedure

### When to use

Use when declarative deployment must wait for resources, controllers, or migration jobs to become ready.

### Steps

1. Draw the dependency graph from resources to their prerequisites and find cycles before defining sync order. For each dependency, identify a readiness signal such as an established API, a ready controller, or a completed migration.

2. Encode the gates with the reconciler's dependency or wave mechanism. Keep independent resources in the same stage where possible. Check hook phase precedence and use explicit health criteria and bounded waits.

3. Make jobs safe to reapply, expose the failing dependency in status, and define how to converge after a failed sync. For migrations, verify the previous workload still works with any schema already applied.

### Common pitfalls

- Apply order alone can advance while a prerequisite is still starting. Gate dependents on usable health and confirm the reconciler observes that signal.

- In Argo CD, a PreSync job runs ahead of ordinary Sync resources even if they have lower wave numbers. Make the job's prerequisites available in time and verify the hook behaves under the sync mode in use. [Argo CD sync phases and waves](https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/)

## Verification

- Reconcile into an empty test environment and update an existing one. Record prerequisite readiness and dependent apply times to prove they occur in order.

- Fail an early dependency and verify that a new dependent revision stays unapplied and status names the failure. Repair the dependency and retry twice, checking convergence and a single migration effect.
