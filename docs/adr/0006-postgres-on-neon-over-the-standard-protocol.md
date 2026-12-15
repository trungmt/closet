---
status: accepted
date: 2026-12-09
---

# Postgres runs on Neon and is reached over the standard protocol, not on Aurora through the Data API

> **Amended on 2026-12-14 by [ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md) and design debt DD-11:** the backend is a long-running process on EC2, not Lambda, and there is no `staging` project for now: one Neon project, for `prod`. The standard protocol, Postgres 18 and scale-to-zero stand, because nothing polls the database.

The backend's Postgres is a Neon project on the paid Launch plan, from the proof path on. Neon bills by use and scales to zero when idle. The NestJS backend on Lambda, outside a VPC, reaches it with the standard `pg` driver over TLS through Neon's pooled endpoint. The local slice runs Postgres in Docker with the same driver and the same major version, so moving to the real environment changes a connection string, not code. Decided in Backend building blocks (the user, 2026-12-09).

## Why

- **The morning target:** Suggestions must appear within 3 s on 99% of mornings (HANDOFF §9).
  - Aurora Serverless v2 resumes in about 15 s, or 30 s or more after a day paused. Nearly every first open of the day would find it paused.
  - Neon wakes in "a few hundred milliseconds" (research 08).
- **No chain of workaround rules.** Reaching Aurora without a VPC means the RDS Data API, and with it:
  - a retry wrapper for `DatabaseResumingException`, which the AWS SDK doesn't retry;
  - no session state between calls;
  - thin Drizzle and Kysely drivers;
  - no public proof that Better Auth runs on it (DD-3's main risk);
  - a different driver locally, since AWS's emulator reportedly runs its Data API on SQLite;
  - warm-up schedules to meet the morning target.
- **Cost:** no monthly minimum. At about 2 h awake a day at 0.25 CU, compute is about US$1.60 a month, against about US$7 for Aurora.
- **Plain Postgres keeps the host a two-way door.** Leaving Neon takes a `pg_dump`, a restore and a new connection string.
- **Launch, not Free:**
  - Free's restore window is 6 hours, too short to recover from a bad migration noticed the next morning.
  - Whether the data processing terms cover Free projects is not stated.

## Considered options

- **Aurora Serverless v2 with auto-pause, through the Data API** (the working assumption from research 04): AWS-native and about US$7 a month, but it brings the wake-up and the Data API problems above. Kept awake, it costs about US$73 a month.
- **PlanetScale Postgres PS-5, single node,** always on at US$5 a month: no wake-up at all. But it is one node with backups every 12 hours, so a failure could lose up to 12 hours of Items and Choices, against "no Item or Choice is ever lost" (§9).
- **A Lightsail managed database,** always on at US$15 a month: AWS, with 7-day point-in-time restore. But it takes three quarters of the cap, and the pricing table shows no encryption at rest on that plan.
- **RDS on AWS's new-account credits** (up to US$200, Free plan up to 6 months): credits lower the bill but don't change the design. An always-on RDS (about US$21–25 a month) breaks the cap once they end, forcing a move in the middle of the project. The cap is reckoned at list price; the credits pay the small AWS bills during the build.
- **Aurora DSQL:** still not plain PostgreSQL. It has optimistic concurrency with retries, one DDL statement per transaction, and at most 10 schemas, against ten modules each owning one. It has no local equivalent.

## Consequences

- **A new outside service holds every account's data except photos:** emails, Details, Choices.
  - Neon's contract is now the Databricks MCSA and DPA: no sale or sharing, and deletion within 30 days after termination on request.
  - The restore window is set within the Launch plan's 7 days, and a deleted project is recoverable for 7 days. So our own copies still expire within 30 days (HANDOFF §11.2).
  - The privacy policy names Neon (Consent and outside services, DD-4).
- **The Cloud learning outcome stays on AWS** (Lambda, SQS, Scheduler, S3, IAM, infrastructure as code), minus a managed AWS database. Neon's Terraform provider is in beta; Platform and delivery takes this into the choice of infrastructure-as-code tool.
- **Connections:**
  - The backend uses the pooled endpoint (PgBouncer in transaction mode), with small pools opened lazily per module role.
  - It retries with backoff and a longer timeout while Neon wakes, as Neon recommends.
  - It relies on no session state: no `SET`, no SQL-level `PREPARE`, no `LISTEN`/`NOTIFY`.
- **Nothing may poll the database.** Neon stays awake while queries arrive; always on, it costs about US$19 a month. Background work goes through SQS ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)).
- **DD-3's main risk is gone:** Better Auth takes a standard `pg` pool. [ADR 0005](0005-sign-in-with-better-auth-and-native-id-tokens.md) and DD-3 are updated.
- **The region follows the backend's** (Platform and delivery). Neon offers Singapore and Sydney; Sydney has Postgres only, which is all we use.
- **Revisit when:**
  - Neon's terms, prices or plans stop fitting the cap or the privacy baseline;
  - the wake-up shows in the morning target's measurements;
  - the backend moves into a VPC, where a managed AWS database becomes affordable.

**2026-12-09, amended by Data ownership, isolation and readiness for deletion (ADRs [0012](0012-accounts-kept-apart-by-row-level-security.md) and [0013](0013-data-kept-ready-for-deletion.md)):**
- **"No session state" means no session-level `SET`.** The account context for row-level security is set transaction-locally (`SET LOCAL` or `set_config(..., true)`) inside each transaction, as Neon's pooling docs recommend for PgBouncer's transaction mode.
- **The restore window is set to 7 days,** the Launch plan's maximum.
- **Neon keeps the pre-restore state as a backup branch** (`{branch}_old_{timestamp}`). Tombstones are replayed from it after a restore.

**2026-12-10, amended by Platform and delivery (ADRs [0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md) and [0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)):**
- **The Region is ap-southeast-1 (Singapore),** for the backend and for both Neon projects.
- **There is one Neon project per environment,** `staging` and `prod`, created from Terraform with Neon's provider, which is in beta and pinned.
- **Each project's compute is fixed at 0.25 CU.** Each gets an active-time quota (150 hours a month in `prod`, 20 in `staging`) if the Launch plan allows quotas.
- **The organization's spending email** is set at US$8.

**2026-12-10, amended by The local slice ([ADR 0018](0018-local-slice-on-seaweedfs-elasticmq-a-dev-poller-and-a-local-debug-build.md)):**
- **The major version is Postgres 18:** `postgres:18.7` locally, and both Neon projects created at 18.
- 18 has been Neon's default for new projects since 5 June 2026. 19 arrived on Neon on 19 November 2026, with some features missing.
- Neon has no in-place major upgrade: moving to 19 means a new project and a dump and restore.
