---
status: accepted
date: 2026-12-08
---

# Modules notice each other's changes by checking revisions on read, not through events

The backend is one NestJS modular monolith. Each module owns a schema, and other modules reach its data only through its interface. When a module keeps a result built from another module's data, it also records the revisions that result was built from. Daily Outfits, for example, keeps the revision of every Item in the set in view. When the result is read, the module asks the owner for the current revisions in one call. If any of them differs, it works the result out again. No module publishes domain events, and there is no transactional outbox.

Background work goes through a job queue: working out Details, deleting an account, and the Morning reminder. The job's state lives in the row of the module that owns it, for example "Details pending since a given time" or a tombstone. Handlers are idempotent, and pending rows that have gone stale are queued again. The exact mechanism is decided in the design map's ticket on backend building blocks.

## Why

- **Nothing in the MVP needs to react before someone reads.** Suggestions are seen only when the app opens, and the Morning reminder runs on a schedule. Checking on read is always current at the moment of reading. Events are only eventually consistent.
- **An outbox relay polls Postgres.** That keeps Aurora Serverless from pausing: about US$73 a month against a US$20 cap.
- **Events held in memory can be lost on Lambda** when the function stops after the commit.
- **Fewer moving parts:** no relay, no event ordering, no inbox de-duplication.

## Considered options

- **Domain events through a transactional outbox:** the common choice for modular monoliths. It is reliable and keeps modules apart, but costs a relay, ordering and idempotent consumers, and it breaks the cost cap here.
- **Events held in memory** (NestJS's event emitter): simple, but can lose a reaction.
- **Direct calls from the changed module:** the dependency points the wrong way. Closet would have to know every module that cares about its changes.
- **Change data capture:** heavy infrastructure, and it stops Aurora from pausing.

## Consequences

- **Every owner exposes a revision for what others build on,** at least Items in Closet. Reading a set in view costs one batched call to the owner.
- **Dependencies point one way only:** the module that builds on data asks the owner, and the owner knows nothing of it.
- **Deleting an account is the one orchestration.** Account deletion calls each module's `forget(account)`.
- **Revisit when** a consumer must react without a reader (another user, or a push in real time), when a module is extracted into its own service, or when an audit trail of changes is needed. Then add an outbox. The revisions already on the interfaces stay.

## Later note

**2026-12-09:** Postgres moved from Aurora to Neon ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)). The cost argument still holds: polling keeps Neon awake too, about US$19 a month always on. The job queue's mechanism is decided in [ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md).
