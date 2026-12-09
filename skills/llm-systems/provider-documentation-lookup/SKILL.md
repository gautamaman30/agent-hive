---
name: provider-documentation-lookup
description: "Use when changing Claude, OpenAI, or Gemini behavior blocks a task and local evidence cannot resolve the provider contract."
---

# Provider documentation lookup

## Procedure

### When to use

Use when changing Claude, OpenAI, or Gemini behavior blocks a task and local evidence cannot resolve the provider contract.

### Steps

1. Record the sanitized error, product, configured endpoint and hosting surface, exact model ID, installed SDK or CLI version, and effective API version including headers, URL path, or SDK defaults.

2. Search the error or parameter with the product and version. For Claude use [claude.dev](https://claude.dev/) and follow official redirects to the matching product, then check [Claude Platform release notes](https://platform.claude.com/docs/en/release-notes/overview) or the [Claude Code changelog](https://code.claude.com/docs/en/changelog) as applicable.

3. For OpenAI use the matching endpoint in the [developer docs](https://developers.openai.com/api/docs) and the [API changelog](https://developers.openai.com/api/docs/changelog). For Gemini check [developer docs](https://aistudio.google.com/docs), [release notes](https://aistudio.google.com/docs/changelog), and [API versions](https://aistudio.google.com/api-reference/api-versions).

4. Cite the applicable first-party page and section or dated release entry. Check support for that model, surface, and API version against the installed SDK before making the smallest compatible change.

### Common pitfalls

- Products with the same provider name can expose different contracts. Match Claude Code, Agent SDK, and Messages separately, distinguish OpenAI Responses from Chat Completions, and distinguish Gemini Developer API from Vertex AI.

- A preview example or newest SDK can hide a mismatch in deployed behavior. Check version-specific defaults, rollout limits, and the resolved package version.

## Verification

- Run one minimal benign example on the affected versions with synthetic input. Record version, expected behavior from the cited section, actual status or error, and whether the change closed the gap.

- If credentials, network, or feature access block the live check, record the unrun check and blocker. Report any offline request-shape validation separately from live behavior.
