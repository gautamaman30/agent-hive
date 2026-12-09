---
name: native-deep-linking
description: "Use when a shared web link must open the correct destination in an installed iOS or Android app."
---

# Native deep linking

## Procedure

### When to use

Use when a shared web link must open the correct destination in an installed iOS or Android app.

### Steps

1. Map verified HTTPS hosts and paths to typed destinations and keep a meaningful web fallback. Check the deployed domain associations against the actual app identifiers and release signing configuration. [Apple Universal Links](https://developer.apple.com/documentation/xcode/supporting-universal-links-in-your-app), [Android App Links](https://developer.android.com/training/app-links/about)

2. Pass launch and in-app deliveries through one parser and dispatcher. Allow known hosts and routes, validate parameters, and queue a validated destination until navigation is ready. Consume duplicate delivery of the same event only once.

3. Check sign-in and resource access before navigation. Preserve the validated destination through sign-in, show a safe fallback for malformed or unavailable destinations, and define back behavior from cold and warm launches.

### Common pitfalls

- A warm launch can push a second copy of the current screen. Handle warm delivery against the existing stack and preserve unrelated in-progress work.

- Debug builds can verify against signing identities different from the released app. Verify association and fallback with a release-signed build on each supported platform.

## Verification

- Open the same verified link on physical iOS and Android devices from a terminated app and from an unrelated screen in a running app. Assert the destination, one navigation event, and the expected back behavior.

- Exercise signed-out, malformed, deleted, and inaccessible destinations plus an app-absent visit. Check authorized continuation after sign-in, safe fallback for rejected destinations, and a usable web page without the app.
