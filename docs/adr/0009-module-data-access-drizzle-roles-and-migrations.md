---
status: accepted
date: 2026-12-09
---

# Each module reaches its data through Drizzle, as its own Postgres role, with its own migration history

> **Amended on 2026-12-14 by [ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md):** the backend runs on EC2, so Lambda's cold start no longer counts in Drizzle's favour. Its other reasons stand.

Each module of the backend:
- defines its tables with Drizzle in its own Postgres schema;
- connects as its own Postgres role, which is granted only that schema;
- keeps its own migration history inside that schema.

A small platform history runs first and creates the schemas, the roles and their default privileges. Migrations run as a separate migrator role. Decided in Backend building blocks (the user, 2026-12-09).

## Why

- **"No module reads another's tables" has to be checked, not hoped for.**
  - An architecture test sees imports. It can't see a module running SQL against another's schema through a shared client.
  - A role per module makes Postgres refuse that, and a test proves it.
- **Drizzle keeps the import test useful.** Each module's tables are TypeScript objects that another module would have to import. A Prisma client exposes every model to every module, where the import graph can't see it.
- **Drizzle fits the rest:**
  - queries read like SQL;
  - `drizzle-kit` writes migrations as SQL to review;
  - Better Auth has an official Drizzle adapter;
  - the runtime is light for Lambda's cold start;
  - it runs on the standard `pg` driver ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)).
- **A migration history per module puts ownership in the database:** whoever owns a schema changes it, and a module split into its own service takes its history along. Modular monoliths on .NET do the same: a DbContext per module, with its migration history table in the module's schema.
- **Reference practice:** Kamil Grzybek's *Modular Monolith with DDD* keeps each module's data in its own schema ("shared data is not allowed") and checks boundaries with architecture tests. It uses no role per module; that is the step taken here to make the promise hold for SQL too.

## Considered options

- **Kysely:** a type-safe query builder that Better Auth uses internally. But migrations are written by hand and types are generated from the database. It gives no extra help with boundaries for the extra work.
- **Prisma:** mature, with its own schema language. One generated client exposes every model.
- **TypeORM:** weaker typing, and no official Better Auth adapter.
- **One shared migration history:** simpler to run, but a single file can change several modules' schemas at once, and ownership blurs.
- **No role per module, only the import test:** what the reference does. The promise would then have to shrink to "no module imports another's tables".

## Consequences

- **Three layers keep a module out of another's data:**
  1. **An architecture test** (for example dependency-cruiser). It fails on:
     - an import into another module's internals;
     - a cycle;
     - Better Auth used outside Identity, or Bedrock outside Item reading. Item reading builds the only Bedrock client, with the SDK's `maxAttempts: 1` ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md), [ADR 0010](0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md));
     - a module reading another module's configuration keys.
  2. **NestJS dependency injection:**
     - a module exports only its interface, under a token (a `Symbol` or an abstract class);
     - no repository or database client is exported, and none is global (`@Global()` only for infrastructure such as configuration and telemetry);
     - `forwardRef` is banned, because a cycle is a design error to reopen;
     - a module's public surface is a contract folder, not a barrel that re-exports module or provider classes.
  3. **Postgres roles:** each module's runtime role may read and write only its own schema, and has no DDL. A test, run as each role, tries another schema and expects `permission denied`.

  Inside one process, code that deliberately reads another module's credentials can't be stopped. Layer 1 bans the configuration keys, and review catches the rest.
- **Connections:** a small pool per role, opened lazily when a request first touches that module, through Neon's pooled endpoint. Whether each role has its own pool or one connection uses `SET LOCAL ROLE` is the implementation agent's call, measured on cold start.
- **Better Auth's tables live in Identity's schema,** through Drizzle's schema objects or a `search_path` set on Identity's role. This is the first thing the local slice checks. If neither works, the fallback is DD-3's own ID-token check.
- **Migrations:**
  - SQL is generated, reviewed in the pull request, and only moves forward; there are no down migrations.
  - Every change follows expand-then-contract, so a migration runs with the code already live, and undoing the backend only moves the Lambda alias back.
  - Where the migrate step sits in the release pipeline is decided in Platform and delivery.
  - A pull request that changes two modules produces two migrations.
- **Locally and in tests,** the same migrate command runs against Postgres in Docker, pinned to Neon's major version. An init script creates the same roles.
- **Cost of the choice:**
  - ten roles and their credentials;
  - grants in the platform history;
  - ten migrate runs, done by one script that loops over them.

**2026-12-09, amended by Data ownership, isolation and readiness for deletion ([ADR 0012](0012-accounts-kept-apart-by-row-level-security.md)):** module roles keep modules apart, and row-level security now keeps accounts apart inside each module's schema.
- **An eleventh runtime role, `closet_sweep`:** SELECT-only, through a policy limited to it, with column grants on ids and job state. It serves the hourly sweep and backfill waves.
- **The migrator owns every table.** Module roles never own a table and never have `BYPASSRLS`, so the policies, which are forced, apply to them.
- **Each module's policies ship in its own migrations,** through Drizzle's `pgPolicy`.
- **The cost of the choice** is now eleven runtime roles plus the migrator.
