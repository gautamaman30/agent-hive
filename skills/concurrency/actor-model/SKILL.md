---
name: actor-model
description: "Use for tasks involving actor, mailbox, message ordering."
---

# Actor model

## Procedure

Give each actor ownership of mutable state and specify mailbox ordering, capacity, and supervision.

## Verification

Restart an actor during message handling and account for duplicates and outstanding replies.
