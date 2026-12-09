---
name: client-form-validation
description: "Use when collecting data in an interactive form that must expose errors and retain work during correction."
---

# Client form validation

## Procedure

### When to use

Use when collecting data in an interactive form that must expose errors and retain work during correction.

### Steps

1. List required fields, format constraints, cross-field rules, and server-only decisions. Normalize input where the field contract allows it.

2. Validate at submit and use blur or edited-field validation when it helps correction. Associate errors with fields and place focus on an error summary or the first invalid field.

3. When the server rejects valid-looking input, map recognized field errors and retain editable values. Represent request failure and submitting state separately.

### Common pitfalls

- Validation on every keystroke can show errors before someone finishes typing. Delay feedback until it is actionable.

- Relying solely on client validation leaves server rules unenforced. Apply authoritative validation at the receiving boundary.

## Verification

- Submit an invalid sample with keyboard only and confirm announced errors, sensible focus, and successful recovery after correction.

- Exercise server field errors, a transient failure, and repeated submit. Check that retained fields stay intact and only one active submission is issued.
