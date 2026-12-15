---
status: accepted
date: 2026-12-09
---

# Background work runs on SQS and EventBridge Scheduler, with the job's state in the owning row, not on a Postgres queue

> **Amended on 2026-12-14 by [ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md):** the backend runs on EC2. The `jobs` Lambda function and its event source mapping become a `worker` process that long-polls each queue and deletes a message only after its job succeeds. At most 2 jobs of a kind run at once, set in configuration. Scheduler sends time-based work as messages. The dev-only poller is dropped ([ADR 0021](0021-local-environment-on-localstack.md)). Queues, DLQs, the job's state in the owning row and the hourly sweep stand. Limits marked for `staging` no longer apply (design debt DD-11). The worker's loop, time limits, kinds of error, `maxReceiveCount` and the tests it adds are in ADR 0020's sections "From upload to Details" and "The worker on EC2". Two rules below change there: the lease is now shorter than the visibility timeout (100 and 120 seconds), and a message whose run is under another job's live lease is hidden until the lease ends, not acknowledged.

Each kind of background job has its own SQS standard queue, read by the backend's `jobs` Lambda function, and its own dead-letter queue (DLQ). Time-based work comes from EventBridge Scheduler. The job's state lives in the row of the module that owns the work, so a job that was committed but never sent can be sent again. An hourly sweep re-sends what has gone stale. This settles the mechanism that [ADR 0003](0003-check-revisions-on-read-not-events.md) left open. Decided in Backend building blocks (the user, 2026-12-09).

## Why

- **A Postgres-backed queue polls the database,** and polling keeps a scale-to-zero database awake: about US$19 a month on Neon ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)), US$73 on Aurora. The choice of queue and the cost cap are one decision.
- **SQS and Scheduler cost nothing at this scale** and are the standard AWS mechanisms. They give retries, DLQs and redrive without our own code.
- **Committing and then sending can lose the job** if the process dies in between (the dual-write problem). Keeping the job's state in the owning row, plus a sweep, recovers it without an outbox relay, which would poll.
- **A Morning reminder per account** fires at that account's time, in its time zone. A cron that searched every 15 minutes for due reminders would wake the database 96 times a day.

## Considered options

- **A Postgres-backed queue** (pg-boss, Graphile Worker): one store, transactional enqueue. But it polls, so it breaks the cap.
- **A transactional outbox with a relay:** reliable, but the relay polls too ([ADR 0003](0003-check-revisions-on-read-not-events.md)).
- **One queue for every kind of job:** less infrastructure. But the kinds need different retries and concurrency: Details is capped by Bedrock's quota, and deletion retries longer.
- **Lambda's asynchronous invocation in place of a queue:** fewer parts, but weaker control over concurrency, redrive and inspection.

## Consequences

- **Messages carry only ids** (account, Item and its reading run, deletion), never content.
- **The job runner creates the account context** only after checking for a tombstone (macro shape).
- **Working out Details.** The job's state lives in the Item's row in Closet:
  - **Reading runs** ([ADR 0010](0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)): each reading of an Item has a `readRunId`, and its message carries the Item's id and that `readRunId`. A run starts only from the upload's `complete`, a backfill wave, or the runbook's reopen; a correction never starts one. Sending the same run again (a redelivery, the sweep) reuses its `readRunId`.
  - **Sends** (a count and the time of the last one) rise each time `complete`, a backfill wave, the reopen or the sweep sends to SQS. They only raise an alert when a job keeps being sent without a result. They never mark it failed.
  - **Attempts** are counted per reading run and rise when a worker claims the job. The claim is a conditional update that requires the run to be the Item's current one, fewer than 5 attempts in that run, and no live lease, so a sixth attempt can't start. It sets a lease as long as the queue's visibility timeout.
  - **One claim, one Bedrock request:** Item reading's single Bedrock client is built with the SDK's `maxAttempts: 1`, so the SDK never retries on its own, and at most 5 Bedrock requests are sent per reading run.
  - **The worker:**
    - acknowledges and stops if the message's run is no longer current or has already ended (done or failed), or another worker's lease is live (dropping a stale job before claiming only saves work: the claim's condition is the guard);
    - after a passing error on attempts 1–4, releases the lease and reports the failure, so SQS delivers again;
    - after the fifth failure, ends the run failed, acknowledges and alerts. An Item with no good reading is then marked failed; an Item that has one (a backfill run) keeps those values and stays in use;
    - writes its result only while its run is still current and it still holds the claim. It writes the worked-out value of every Detail, corrected ones included; a correction is kept apart and wins on read, Detail by Detail.
- **The hourly sweep,** whether or not the app is opened:
  - **Details:** Items whose current reading run is in flight, whose lease is absent or expired, and that were never sent or last sent more than 15 minutes ago. With 5 attempts already used in the run, the run ends failed as above and an alert is raised; otherwise the job is sent again, with the same `readRunId`, to the queue its run came from. An eligible job is picked up 15–75 minutes after it went stale.
  - **Deleting an account:** an unfinished deletion last sent more than an hour ago is sent again. Deletion has no failed state. Its alerts rise with the attempts, and one fires if a deletion is older than 7 days (the deadline is 30).
  - **Uploads:** a photo that arrived without `complete` for an hour goes through the same `complete` logic, GPS check included. An Item with no photo after 24 hours is removed. An abandoned upload completes itself within 1–2 hours.
  - **Its cost:** about US$1.60 a month, an estimate of the sweep's own compute on Neon's Launch plan. It assumes 24 wake-ups a day, each keeping a 0.25 CU compute awake for the 5-minute minimum, at US$0.106 per CU-hour (2026-12-08). Wake-ups that overlap the user's own use cost less.
- **A redelivered message continues safely:**
  - Details is keyed by the Item and its reading run; a message from an older run is dropped.
  - A deletion records its progress per module and continues where it stopped; every `forget` is idempotent.
- **Backfill after a reader changes:**
  - A wave is declared in the release that changes the reader version (model, prompt or value lists), and starts only once that release passes measurement ([ADR 0011](0011-judgments-measured-on-our-own-labelled-sets.md)).
  - It runs on its own queue and DLQ, with the same handler and low concurrency, so it never crowds out new uploads.
  - It picks Items whose last good reading came from an older reader and that have no run in flight, and gives each a new reading run. Failed Items are left to the runbook's reopen.
  - Each wave has a budget, 2 Bedrock requests per Item, counted in the claim. When it is spent, the wave pauses, Items keep their current values, and an alert fires.
  - The estimate is about US$0.12 per 300 Items. It assumes Claude Haiku 5.5 on the global route at US$0.10 and US$0.50 per million input and output tokens, an image of about 1 MP (about 1,300 tokens), a prompt of about 2,000 tokens, an answer of about 200, one request per Item, and on-demand prices. Each wave reports what it actually spent, from recorded token counts.
- **The Morning reminder:**
  - Messages creates, changes and deletes one Scheduler schedule per account; `forget` deletes it.
  - The worker drops a job that arrives more than 30 minutes after its original scheduled time.
  - It checks that the account has no tombstone, the reminder is still on, and the schedule's revision matches the current setting.
  - It then claims the send through a unique (account, local date), so one worker at most sends that day's message.
  - A worker that dies between claiming and sending loses that morning's reminder. The MVP accepts this (design debt DD-5).
- **DLQs and the redrive runbook:**
  - Each DLQ keeps messages 14 days, the most SQS allows, and alerts as soon as one arrives. On a standard queue, expiry counts from the original enqueue, so time spent in the source queue is lost.
  - The developer, the only operator, handles them. A runbook per queue says:
    1. read the message (ids only) and find the cause in the logs;
    2. fix and release;
    3. reopen the failed Items: each gets a new reading run, with its own budget of 5 Bedrock requests, goes back to pending, and its job is sent;
    4. for Details, purge the DLQ once its messages are read: they carry the old `readRunId`, so redriving them does nothing. For deletion, redrive the DLQ or leave it to the sweep;
    5. check that the alert clears.
  - The reminder's DLQ is read and emptied, never redriven: a late morning message is wrong.
- **Tests that must exist:**
  - a timeout on the fifth attempt ends failed, with no sixth call;
  - a message delivered again before the sweep is processed once;
  - Bedrock is called at most 5 times per reading run, whatever the path;
  - a race: run A's message is delivered again after the reopen created run B, and A's result arrives late. A's message claims nothing and A's result writes nothing; run B keeps its own budget and its result;
  - a Color correction made while a run is in flight is still what the Closet shows after the run writes;
  - a backfill wave pauses when its budget is spent.

  These run with a fake Bedrock and real Postgres.
- **Locally,** the same handlers run against an SQS-compatible emulator. The local slice needs only the Details queue.

**2026-12-09, amended by Judgments ([ADR 0010](0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)):** the Bedrock limit counts per reading run, not per Item, because a backfill wave or a reopen starts a fresh reading. Messages carry a `readRunId`; the SDK's retries are off; the backfill queue and its budget were added; the runbook's reopen creates a new run and the Details DLQ is purged, not redriven. The earlier wording was "Bedrock is called at most 5 times per Item, whatever the path", with a reopen resetting the attempts and the DLQ redriven.

**2026-12-09, amended by Data ownership, isolation and readiness for deletion (ADRs [0012](0012-accounts-kept-apart-by-row-level-security.md) and [0013](0013-data-kept-ready-for-deletion.md)):**
- **Reading across accounts:** the hourly sweep and the choice of a backfill wave's Items read through `closet_sweep`, a SELECT-only role limited to ids and job state. Each (account, Item) pair it returns is handled under that account's context, after the tombstone check.
- **Deletion runs every `forget` twice:** once at once, and again after a fence of at least 1 hour (the longest of a PUT slot, a job's lease and a request's timeout). Then the confirmation email is sent, and Identity forgets last.
- **A job writes only into a row it claimed that still exists,** and never inserts a row that `forget` would remove.
- **Retention:** each source queue keeps messages 4 days (the default); DLQs keep 14.
- **Tombstones** are kept as long as the consent record, so a late message always finds one.

**2026-12-10, amended by Platform and delivery ([ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)):** each part that can run away gets a limit, so spending stays bounded while billing data lags.
- **Bedrock:** Item reading counts its requests before each one. Past 600 a day in `prod` (100 in `staging`), readings wait for the next day and an alert fires. Nothing is marked failed for it.
- **New Items:** at most 300 a day per account. Past that, Closet refuses the upload slot with its reason.
- **Photo size:** the presigned PUT is signed for at most 10 MB.
- **Concurrency:** each queue's event source has a maximum concurrency of 2.
- **Schedules in `staging`** are off, except while a test runs.

**2026-12-10, amended by The Suggestion engine:** the upload carries a thumbnail.
- **Why:** three Suggestions at up to four pictures each, at about 2048 px, come to about 5–8 MB. That is too much for the 3-second target on a phone network.
- **What the phone does:** it makes a small rendition (about 512 px) beside the 2048 px copy, and both go up in the same three steps.
  - The slot returns a presigned PUT for each, both under the account's prefix, both with `If-None-Match: *`.
  - `complete` checks both objects, the GPS check included. The upload sweep does the same.
- **What Closet does:** it keeps the thumbnail with its photo, written once and deleted with it, on the photo's retention ([ADR 0013](0013-data-kept-ready-for-deletion.md)). Item reading never reads it.
- **When:** it is built with the upload in the local slice, so the upload contract is built once.

**2026-12-10, amended by The local slice ([ADR 0018](0018-local-slice-on-seaweedfs-elasticmq-a-dev-poller-and-a-local-debug-build.md)):** locally, the queue is ElasticMQ.
- **The poller:** a dev-only poller, never deployed, calls the `jobs` handler in process under the event source mapping's contract, partial batch responses included. A test proves the contract.
- **The sweep:** the same runner fires it on an interval set in configuration, in place of EventBridge Scheduler.
- **The handler:** `jobs` keeps its native Lambda handler, not the Lambda Web Adapter.
- **The storage emulator:** SeaweedFS. The S3 client sets `requestChecksumCalculation: "WHEN_REQUIRED"` in every environment, so presigned PUTs carry no checksum of an empty body.
