---
name: localization
description: "Use when user-facing messages or layout must adapt to another language, script, or locale."
---

# Localization

## Procedure

### When to use

Use when user-facing messages or layout must adapt to another language, script, or locale.

### Steps

1. Separate translated text from identifiers and use locale-aware formatting for dates, numbers, and plurals.

2. Pass whole messages and named substitution values to translators and use plural selection from the locale.

3. Apply direction-aware layout and format numbers and dates using the user's explicit locale and time zone.

### Common pitfalls

- Concatenated fragments freeze source-language word order. Translate a complete sentence with placeholders.

- Using translated display names as keys breaks saved selections. Store stable IDs and translate only at presentation.

## Verification

- Exercise a right-to-left locale, long translations, and plural boundaries.

- Render zero, one, and several items with a long translation and inspect clipping, punctuation, and direction.
