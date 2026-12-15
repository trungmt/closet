---
status: accepted
date: 2026-12-09
---

# Accounts are kept apart by row-level security under a transaction-local account context, as well as by scoping in the application

Every table that holds an account's data has Postgres row-level security (RLS) turned on and forced. Its policy admits only rows whose account matches the account context of the current transaction. The account context reaches Postgres through one helper, which opens a transaction and sets the context for that transaction only. Queries still filter by account in the application, and RLS sits underneath as the database's own check. Photos are reached only through short-lived presigned links. Decided in Data ownership, isolation and readiness for deletion (the user, 2026-12-09).

## Why

- **Keeping each account's data apart is a one-way door** (HANDOFF §11.2).
- **The isolation tests (§11.5) reach every endpoint, but not everything.** They don't cover the job handlers, the hourly sweep, backfill waves, or a new endpoint before its test exists. If one query there forgets its account filter, it leaks, and no test notices.
- **This follows the same argument as [ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md):** a promise has to be checked, not hoped for. That ADR made Postgres refuse one module's SQL against another module's schema. Keeping accounts apart is a privacy promise, which weighs more than a promise between modules.
- **It fails closed.** When no context is set, `current_setting('app.account_id', true)` returns NULL, and the policy admits no row.
- **A buggy `forget(account)` can't touch another account,** because it runs under the account's own context.
- **What the primary sources say** (read 2026-12-09):
  - **PostgreSQL docs, "Row Security Policies":**
    - with RLS on and no policy, "a default-deny policy is used";
    - "Table owners normally bypass row security", unless `FORCE ROW LEVEL SECURITY` is set;
    - "Superusers and roles with the BYPASSRLS attribute always bypass" it;
    - a policy can be limited to a role, to a command, or to both.
  - **PostgreSQL docs, `set_config`:** with `is_local` true, the new value "will only apply during the current transaction".
  - **Neon docs, "Connection pooling":**
    - the pooled endpoint is PgBouncer in transaction mode, where session-level `SET` is unsupported;
    - the docs recommend `SET LOCAL` inside a transaction "so the setting reverts when the transaction ends".
  - **Drizzle docs, "Row-Level Security":** tables declare RLS and `pgPolicy` policies, which `drizzle-kit` manages with the module's migrations.
  - AWS's database blog post on RLS for multi-tenant data couldn't be read in this session, so it isn't cited.

## Considered options

- **Scoping in the application only:** what many modular monoliths do, and simpler. It leaves the gap above, with only review to close it.
- **RLS only, with no filter in the application:** this hides intent from readers of the code and from the query planner. The application filter stays.
- **`BYPASSRLS` for the sweep:** that role would see and change every column of every account in Closet, Details included.
- **Asking Identity for every account, then sweeping one account at a time:** N queries an hour, and a dependency of Closet on Identity that exists only for this.
- **A schema or database per account:** heavy, with ten modules times N accounts, and nothing in the cost cap or the workload asks for it.

## Consequences

- **The policy:**
  - Each per-account table has RLS enabled and forced.
  - Its policy compares the row's account with `current_setting('app.account_id', true)`, both for reading (`USING`) and for writing (`WITH CHECK`).
  - The migrator role owns the tables. The module roles never own them and never have `BYPASSRLS`.
- **The account context in Postgres:**
  - It is set only by one helper in `shared`. The helper opens a transaction and sets the context transaction-locally, with `set_config(..., true)` or `SET LOCAL`.
  - Every per-account database access runs inside such a transaction.
  - [ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)'s "no session state" means no session-level `SET`. A transaction-local setting is what Neon's pooler expects.
  - As before, only the API guard and the job runner (after its tombstone check) create the account context.
- **Not under RLS, each for a reason:**
  - **Identity:** it creates the account context, and Better Auth looks up a session by its token before the account is known. It holds no Closet contents, and the guard tests prove its isolation.
  - **Account deletion:** it holds only ids, dates and progress, and its work spans accounts.
  - **Weather's forecasts per city:** they belong to no account. The city an account chose is under RLS.
- **Reading across accounts: `closet_sweep`, an eleventh runtime role:**
  - It may only SELECT, through a policy limited to it.
  - Column grants limit it to ids, the account, the state of the Item and its reading runs (pending, uploading, sends, attempts, lease, times), and the reader version of the last good reading. It sees no Details, no photo key and no content.
  - It serves the hourly sweep and the choice of a backfill wave's Items ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)). It returns (account, Item) pairs.
  - Each pair is then handled by the job runner: it checks for a tombstone, creates that account's context, and lets the normal Closet role do the work under RLS.
  - An architecture test lets only the sweep and the backfill selection use its connection. If it were misused, the worst exposure is which account has which Item in which state.
  - When Improvement figures' review across accounts is built, it follows the same pattern.
- **Photos:**
  - The bucket is private, with Block Public Access on.
  - Keys start with the account id: `{account}/{item}/{photo}`. Photos are write-once, and a new photo gets a new id ([ADR 0010](0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)).
  - Closet issues a presigned link only after reading the Item under the caller's account context:
    - GET links last 1 hour;
    - PUT slots last 15 minutes.
  - S3 docs: a link signed with a role's temporary credentials stops working when the role's session expires, even if its own expiry is later. The app then asks for a new one.
  - The app caches pictures by photo id, not by link, so a new link doesn't download the picture again.
- **Tests:**
  - **A catalog test:** every table in a per-account schema has RLS enabled and forced, with its policy. A new table without them fails the build.
  - **Per module role:**
    - with A's context, B's rows are invisible;
    - writing a row that carries B's account fails `WITH CHECK`;
    - with no context, no row is visible.
  - **An architecture test:** only the helper sets `app.account_id`.
  - The isolation tests of §11.5 stay as they are, through every endpoint, with real sessions.
- **What this doesn't stop:** code that deliberately sets the context from a value in the request. The rule that only the guard and the job runner create the context, the architecture test and review cover it.
- **Cost:**
  - a transaction around every per-account access;
  - a policy per table;
  - eleven runtime roles plus the migrator;
  - debugging in `psql` needs a context to be set first.
