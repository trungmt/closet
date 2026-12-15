---
status: accepted
date: 2026-12-09
---

# Data is kept ready for deletion: found by account, our copies on fixed clocks, every forget run twice, tombstones kept

> **Amended on 2026-12-14 by design debt DD-11:** there is no `staging` account for now. Where the measurement set's bucket lives is decided when the Measurement block is planned ([ADR 0011](0011-judgments-measured-on-our-own-labelled-sets.md)).

Every piece of an account's data can be found by its account id: every row carries the id, and every object key starts with it. Deletes are real, never flags. Every copy of our own that can't be deleted one account at a time expires on a fixed clock well inside 30 days. Deleting an account ends its sign-in at once, then runs every module's `forget` twice: once straight away, and once after anything already in flight can no longer land. Tombstones are kept as long as the consent record, and they are replayed from Neon's pre-restore branch after a restore. Decided in Data ownership, isolation and readiness for deletion (the user, 2026-12-09).

## Why

- **HANDOFF §11.2 makes data ready for deletion from the first slice,** so that account deletion, built later (§11.6), is never blocked. The privacy baseline is DD-4.
- **The tombstone check alone leaves three concrete holes:**
  1. **A job that started before the tombstone writes after `forget`.** For example, a Details worker checks, finds no tombstone, claims the Item and calls Bedrock; meanwhile the user deletes, and Closet's `forget` removes the Items. The worker then writes.
  2. **A photo can land after `forget`.** A PUT slot issued at 08:00 lives 15 minutes. Deletion starts at 08:01, and `forget` clears the prefix at 08:02. The phone's upload finishes at 08:05 and leaves an object with no row, which no sweep will ever find.
  3. **A restore can bring a deleted account back.** Restoring to a point before the deletion also removes its tombstone, so "replay from the tombstones" finds nothing to replay.
- **Checking the tombstone inside each module's transaction isn't possible:** tombstones live in Account deletion's schema, and no transaction crosses schemas ([ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md)).

## Considered options

- **Soft delete with flags:** this keeps the data around, so every query and every RLS policy ([ADR 0012](0012-accounts-kept-apart-by-row-level-security.md)) would have to skip flagged rows. The fixed clocks below already give a window for recovery.
- **One pass of `forget` plus the tombstone check:** leaves holes 1 and 2.
- **A ledger of deletions outside Postgres:** an extra write on each deletion that is needed only once a backup exists outside Neon. There is none.
- **Per-account encryption keys destroyed on deletion:** already rejected in HANDOFF §11.2.
- **Removing past days with a sweep across accounts:** recorded as the better route under DD-6.
- **For the measurement set:**
  - pointing at the Closet's photos instead of copying them would give CI access to production photos;
  - keeping the first user's photos out of the set would undo part of [ADR 0011](0011-judgments-measured-on-our-own-labelled-sets.md).

## Consequences

- **Found by account:**
  - Every per-account row carries the account id itself, child rows included, because no join crosses a schema.
  - Every object key starts with it ([ADR 0012](0012-accounts-kept-apart-by-row-level-security.md)).
  - Messages keeps one Scheduler schedule per account, and push tokens by account.
  - Account ids are random and never reused.
- **Real deletes:**
  - No soft-delete flags anywhere.
  - A deleted Item leaves only its bare id in other modules (in sets in view, Choices and Unavailable). Those ids are dropped on the next read, when the revision check finds the Item gone ([ADR 0003](0003-check-revisions-on-read-not-events.md)).
- **Our own copies and their clocks:**

  | Copy | Clock | Note |
  |---|---|---|
  | Neon's history (restore window) | 7 days, the Launch plan's maximum | [ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md) |
  | A deleted Neon project | 7 days | Neon's own |
  | Old photo versions in S3 | Versioning on; noncurrent versions expire after 7 days | Matches the restore window, so a restore within 7 days finds its photos. S3 may remove objects a little after their expiry date |
  | CloudWatch Logs | 14 days | The default keeps logs forever, and deletion can lag up to 72 hours. 14 days matches the DLQ. Logs never carry an account id or Closet contents |
  | SQS | 4 days on a queue, 14 days on a DLQ | Messages carry ids only |
  | S3 server access logs, CloudTrail data events | Off | Object keys carry account ids |
  | The phone | Wiped when its session ends or is refused | Covers sign-out, deletion, and a refused session |

  If Platform and delivery chooses R2, photos have no recovery copy at all, because R2 has no versioning.
- **Deleting an account:**
  1. **At the start, in the request:**
     - Account deletion writes the tombstone.
     - Identity ends every session and removes the sign-in link (provider, `sub`). It keeps only the email and the language, for the confirmation email.
     - A new sign-in with the same Google account creates a fresh Account. For a while, the Operator's lookup by email may find two Accounts.
  2. **First pass:** the deletion job calls every module's `forget`, recording progress per module.
  3. **Second pass:** after a fence of at least 1 hour, the job calls every `forget` again. The fence is the longest of:
     - a PUT slot's lifetime;
     - a job's lease (the queue's visibility timeout);
     - a request's timeout.

     Every `forget` is idempotent, so the second pass is the same code.
  4. **The confirmation email,** then Identity's `forget`, last.
- **Jobs write only into a row they claimed that still exists.** They never insert a row that `forget` would remove. Hole 1 then writes nothing, and the second pass clears hole 2.
- **Consent's `forget`** keeps the consent record and adds the date of deletion. How long the record is kept is decided in Consent and outside services.
- **Tombstones:**
  - They hold the account id, the start, the deadline and progress per module.
  - They are kept as long as the consent record, so the job runner's check is right even for a message 14 days old in a DLQ.
- **Replay after a restore:**
  - Neon keeps the pre-restore state as a backup branch (`{branch}_old_{timestamp}`).
  - The replay reads, from that branch, every tombstone newer than the restore point, and starts those deletions again together with the unfinished ones.
  - Until the replay is built (DD-4), a runbook does this by hand.
  - It holds as long as that branch is readable. A backup kept outside Neon would first need a ledger of deletions outside Postgres.
- **Data that ends on its own:**
  - Past days' sets and Occasions are removed at the account's next visit (design debt DD-6).
  - A Choice without the Wear history consent is removed once its Items stop being Unavailable.
- **The measurement set** ([ADR 0011](0011-judgments-measured-on-our-own-labelled-sets.md)):
  - A photo the first user agrees to give is copied into the set's private bucket. The set's manifest records which account it came from; the developer's own photos carry none.
  - The set has an owner with its own `forget(account)`. Account deletion calls it, and so does withdrawing that purpose, so the photos and their labels leave the set. The forget test covers it.
  - The bucket keeps the same 7-day clock for old versions.
  - CI and the measurement reports keep no copy of a photo. Each run records the version of the set it ran on.
  - This is built when the first such photo joins.
- **Candidates (on paper):**
  - the same rules as Closet;
  - selfies and images of a Look sit under a temporary prefix, are deleted after the answer, and a 1-day lifecycle rule is the safety net.
- **Tests:**
  - **The forget test,** already required: a data-keeping module without `forget` fails.
  - **After both passes,** nothing of the account remains: no row carrying its id in any schema (checked as the migrator in tests), no object under its prefix, and no schedule.
  - **A Details write after `forget`** writes nothing.
  - **A PUT that lands after the first pass** is gone after the second.

  The deletion drill before the first user (§11.6) runs on these.

**2026-12-10, amended by Platform and delivery ([ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)):**
- **The measurement set's bucket is in the `staging` account.**
- **A narrow cross-account grant:** prod's `jobs` role may only `s3:PutObject` and `s3:DeleteObject` on that bucket. It uses this to copy in a photo the first user agrees to give, and the set's `forget` uses it to remove one.
- CI never reads production.
