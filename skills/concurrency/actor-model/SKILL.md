---
name: actor-model
description: "Use when serialized message handling should own a mutable entity or resource."
---

# Actor model

## Procedure

### When to use

Use when serialized message handling should own a mutable entity or resource.

### Steps

1. Give each actor ownership of mutable state and specify mailbox ordering, capacity, and supervision.

2. Define message identities, reply correlation, and what ordering senders can observe.

3. Bound mailbox growth and decide how pending requests are retried or failed on actor restart.

### Common pitfalls

- Awaiting a peer that needs this mailbox can deadlock. Return to the receive loop and handle a correlated reply.

- Passing mutable references bypasses mailbox isolation. Copy messages or transfer ownership explicitly.

## Verification

- Restart an actor during message handling and account for duplicates and outstanding replies.

- Fill the mailbox to capacity, restart the receiver, and account for every admitted message and reply.
