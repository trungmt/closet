---
status: accepted
date: 2026-12-14
---

# The backend runs on one EC2 instance, as an API process and a job worker reading SQS, not on Lambda

The NestJS modular monolith is built once into one Docker image. On one EC2 instance in Singapore (ap-southeast-1), that image runs as two processes: `api`, which serves requests, and `worker`, which reads the job queues. They take the place of the `api` and `jobs` Lambda functions. Postgres stays on Neon ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)). Background work stays on SQS and EventBridge Scheduler, with each job's state in the row that owns it ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)).

Decided by the user on 2026-12-14, after their mentor reviewed the plan. The worker's part was detailed the same day from the user's planning brief, which asked for the trade-offs, the failure cases and the assumptions still to be checked. Nothing here is built or measured yet: every number is a starting value, checked as the "Assumptions" section says.

## Why

- **Lambda was chosen for the US$20 cap, and the cap is no longer strict.** The user said on 2026-12-14 that US$20 a month was a guess, not a limit, and that services worth paying for may go over it. In research 04 (Singapore prices, 2026-12-07), an EC2 t4g.micro setup came to US$13.45 a month and a t4g.small one to US$21.19, while Lambda came to about US$7. That price gap was the main reason for Lambda.
- **NestJS is built as a long-running server.** Running it on Lambda works: NestJS documents it ([Serverless](https://docs.nestjs.com/faq/serverless)), and this design used the [Lambda Web Adapter](https://github.com/awslabs/aws-lambda-web-adapter). But it brings cold starts, a 15-minute limit per run and a second shape for jobs.
- **One image and one machine are the simplest thing to package and run for the MVP.**
- **The same code runs everywhere.** The worker that reads SQS on the developer's computer is the one that runs in prod. The dev-only poller that imitated Lambda's event source mapping is gone ([ADR 0021](0021-local-environment-on-localstack.md)).
- **It is the common setup, and the mentor knows it.** A server process on a VM is what most teams run and what the mentor can help with.
- **The worker should be light on the instance.** This is an assumption, checked below. A job mostly waits on Bedrock. The worker never resizes photos: the browser makes both renditions ([ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md)). The API never touches photo bytes, because photos go straight to S3 through presigned links.

## Considered options

- **Lambda** (the earlier design: `api` through the Lambda Web Adapter, `jobs` with its native handler).
  - Pros: near-zero cost at idle, an undo by moving aliases, and jobs that can't slow the API.
  - Cons: cold starts, the 15-minute limit, and a dev-only poller to imitate the event source mapping.
  - Given up now that the cap is relaxed.
- **API on EC2, jobs on Lambda:** jobs scale apart from the API. But it means two runtimes to build, test and deploy, and the poller would come back for local runs. It is the first way out if the shared instance falls short (below).
- **ECS on Fargate:** containers without a server to patch. With an ALB and RDS, research 04 put it at about US$60 a month. An ALB alone costs US$18.40, plus US$7.30 for its two public IPv4 addresses.
- **One process for both API and jobs:** fewer parts. But a slow batch of jobs would then slow requests, and the two could not be restarted apart.

## The direction

- **One image, two processes.** `api` and `worker` start from the same image, each with its own entry point. Module boundaries are unchanged ([ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md), [ADR 0012](0012-accounts-kept-apart-by-row-level-security.md)).
- **Nothing polls Postgres,** so Neon can still scale to zero between requests ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)).
- **Release and undo.** CI builds the image once, tags it with the commit, and the same image reaches prod. Undoing a release runs the previous image again. The mechanism is decided when step 2 is planned again.
- **Only local and prod** for now, with no `staging` (design debt DD-11).

## From upload to Details

1. **The slot.** The API's upload slot creates the Item as `uploading`, with an `uploadId`, and returns presigned PUTs for the photo and its thumbnail. Both keys sit under the account's prefix and carry the `uploadId`. That is how a photo is tied to its Item.
2. **The PUTs.** The browser uploads both objects straight to S3, with `If-None-Match: *`.
3. **`complete`** is idempotent. Closet checks that both objects are there and that the photo carries no GPS. In one transaction, it then starts the Item's reading run and marks Details pending. After the commit, it sends the job to SQS: the Item's id and the run's `readRunId`, never content.
   - If the process dies between the commit and the send, the hourly sweep sends the job later ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)).
4. **The worker** claims the run, reads the photo from S3, calls Bedrock, and saves the Details (below).
5. **The browser** sees each Item's state through the API and refreshes it while any Item is uploading or being read.

**S3 event notifications are not used.** The planning brief proposed that S3 itself send the job when a photo arrives. Closet's `complete` sends it instead, because:
- the GPS check must pass before any reading. A photo carrying GPS is rejected and never reaches Bedrock;
- each upload writes two objects, so S3 would send two events;
- an S3 event carries only the key, and it can arrive before `complete`;
- the hourly sweep already completes an abandoned upload within 1–2 hours.

Revisit this if abandoned uploads become common enough that the sweep's delay hurts. S3 events could then trigger the same `complete` logic sooner.

**A photo is never replaced.** Photos are written once ([ADR 0010](0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)), so a new photo is a new Item. Two things can happen while a reading is in flight:
- **The user deletes the Item.** The claim and the write need the Item's row to still exist, so they do nothing. A photo already gone from S3 counts as "Item gone": the message is acknowledged and nothing is marked failed.
- **The user corrects a Detail.** The correction is kept apart and still wins after the run writes ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)).

## The worker on EC2

[ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)'s contract stands. A job claims its reading run with a conditional update and a lease. It makes at most 5 attempts per run, with the SDK's own retries off. A result is written only while its run is current. What Lambda's event source mapping used to do, the worker now does itself.

- **Taking work.**
  - The worker long-polls each queue, waiting up to 20 seconds for a message.
  - It asks only for as many messages as it has free slots. The limits are per queue and per worker process, set in configuration. Starting values: 2 for the Details queue and 1 for the queue of scheduled work (the sweep). A backfill queue, once it exists, gets 1.
  - The MVP runs exactly one worker process, on one instance, so these limits are also the whole system's: at most 2 Bedrock requests in flight. The `api` process never calls Bedrock.
  - A second worker process or instance would multiply the limits. Before one is added, the per-process limits are set again from the total wanted. The daily Bedrock cap is counted in Postgres, so it holds whatever the number of processes.
  - When a poll fails, the worker waits before the next one: from 1 second, doubling up to 60, with jitter. A successful poll resets the wait. The same wait applies while Postgres can't be reached.
- **One job, in order:**
  1. the claim, a short transaction of its own;
  2. reading the photo from S3;
  3. the Bedrock request, outside any transaction;
  4. one transaction that saves the Details and ends the run as done;
  5. deleting the message, only after that commit.
- **Time limits.** Starting values, measured once jobs run, each shorter than the next:
  - the Bedrock request times out after 30 seconds;
  - the whole job is cut off 60 seconds after the claim, and that counts as a failed attempt;
  - the claim's lease in Postgres lasts 100 seconds from the claim;
  - the queue's visibility timeout is 120 seconds from the receive.

  The visibility timeout is never extended while a job runs: a job is cut off at its limit, so it can't outlive its lease. If measurements put jobs near the limit, all three rise together.
- **The message and the lease are two different things:**
  - **The visibility timeout** belongs to SQS. It decides when a received message can be received again. It is not a lock: a standard queue may deliver a message twice, and on rare occasions may deliver one again after it was deleted ([DeleteMessage](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/APIReference/API_DeleteMessage.html)).
  - **The lease** belongs to the reading run's row in Postgres. It says which job may work on the run, and until when. The row is the truth; the message only wakes a worker.
  - **They are lined up so that the lease ends before the message comes back.** The lease starts at the claim, a moment after the receive, and is 20 seconds shorter than the visibility timeout. Neon wakes "within a few hundred milliseconds" (research 08), so the gap covers it.
  - **On each receive,** the worker reads the row:
    - the Item is gone, or the run is not current or already ended: it deletes the message;
    - another job's lease is still live: it hides the message until a few seconds after the lease ends, and does not delete it;
    - otherwise it claims the run, which starts the next attempt.

    The second rule replaces [ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)'s "acknowledges and stops" for a live lease. Deleting there could drop the only message of a run whose worker has died. The sweep would then find the run only 15 to 75 minutes later.
  - **A retry sooner than the timeout.** After a passing error, the worker first records the failure and ends its lease, in one transaction. It then changes the message's visibility to the delay it wants. SQS counts the new timeout from that call. The change holds for this receive only: on the next receive, the queue's 120 seconds apply again ([ChangeMessageVisibility](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/APIReference/API_ChangeMessageVisibility.html)). So delays of 10, 30, 60 and 120 seconds work whatever the queue's default.
    - If the transaction fails, the worker leaves the message alone. It comes back after 120 seconds, when the lease has ended anyway.
    - If the visibility change fails, the message also comes back after 120 seconds: later than planned, nothing worse.
  - **A worker that dies mid-job** leaves its lease to end on its own, at most 100 seconds after the claim. Its message comes back 120 seconds after the receive, and the next receive claims the next attempt.
  - **A delete that fails** after the commit leaves the message to come back. The run has ended, so the message is deleted then. A delete must use the latest receipt handle: SQS accepts an older one without deleting anything, which ends the same way.
- **Kinds of outcome:**
  - **Nothing to do:** the Item's row or its photo is gone, or the run is not current or already ended. The worker deletes the message and changes nothing.
  - **Permanent for this photo:** Bedrock rejects the image itself, or the photo can't be decoded. The run ends failed at once, with no retry, and the message is deleted.
  - **Passing:** a timeout, throttling, a 5xx, a network error, a lost database connection, or an answer outside the value lists. It is retried after 10, 30, 60 and then 120 seconds. After the fifth attempt, the run ends failed and the message is deleted.
  - **Faults in our own setup:** access denied, a model not enabled, or a request we build wrongly. Every photo would hit them, and retrying won't help. But they are our mistake, not the photo's.
    - For the MVP they count as passing errors and raise an alert the first time they happen.
    - Once the fault is fixed, the runbook reopens the Items that ended failed.
    - Revisit if they happen: the worker could then pause instead of failing photos.
  - **Not clothing:** a valid answer, not an error. The photo is turned away with its reason (HANDOFF §3.4).
- **Retries are counted once.** A run makes at most 5 Bedrock requests, whatever path the job takes; throttled requests count too.
  - Only the Bedrock client has the SDK's own retries off ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)), so each attempt is exactly one request.
  - The S3 and SQS clients keep the SDK's standard retries, because their calls are cheap and safe to repeat. Within a job they are still bounded by its 60-second limit.
- **The retry budget against the 10-minute target.**
  - An attempt lasts at most 60 seconds, and the delays add up to 220 seconds.
  - If every attempt runs to its limit, the run ends failed 520 seconds (about 9 minutes) after the first claim. With quick errors, it takes about 4 minutes.
  - So the target in the table below holds from the first claim, as long as no worker dies. Each death adds up to 120 seconds, and waiting in the queue behind other photos comes on top.
- **Attempts and receives are counted apart:**
  - **Attempts** are counted in Postgres, per reading run. They rise at each claim, stop at 5, and so bound Bedrock's requests. They decide when a run ends failed, and so what the user sees.
  - **Receives** are counted by SQS, per message (`ApproximateReceiveCount`). They rise at every receive, whatever follows: a claim, a hide because of a live lease, a database that can't be reached, a crash before the claim. A message the sweep sends again is a new message, counted from zero.
  - **The source queue's `maxReceiveCount` is 10:** the 5 attempts, plus room for hides and outages. A run whose 5 attempts fail ends failed and its message is deleted, so passing errors alone never fill the DLQ.
- **What can reach the DLQ:**
  - a message the worker can't parse, or one that crashes it before it can claim;
  - a message received again and again while Postgres can't be reached, or while its run stays leased.

  So a message in the DLQ can belong to a run that is fine. The DLQ is a reason to look, not a verdict on a photo.
- **The user's view never comes from the DLQ.** The Item's row is the truth. A run still in flight, with no live lease and no send for 15 minutes, is sent again by the sweep as a new message, so it still ends done or failed ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)).
- **A message in a DLQ raises an alert.** The runbook reads it, fixes the cause, and purges it ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)). A run still in flight is sent again by the sweep; a failed one is reopened with a new run.
- **The two crashes the brief named, and what each costs:**
  - **The worker dies after Bedrock answers but before the commit.** The lease expires, SQS delivers the message again, and the next claim is a new attempt that calls Bedrock again. Only one result is saved, but that photo costs one more request, about US$0.0004 ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)'s price assumption). The attempt cap bounds it.
  - **The worker dies after the commit but before deleting the message.** When the message comes back, the run has already ended. The worker deletes the message and doesn't call Bedrock.
- **Stopping and starting.**
  - On `SIGTERM`, the worker stops polling at once and lets running jobs finish within their 60-second limit. The container's stop grace period is longer than that, starting at 75 seconds.
  - A job killed anyway keeps its message invisible until the lease expires. The job is then claimed again, and the attempt counts.
  - Each process restarts on its own when it exits, and both start when the instance boots.
  - After a host failure, the instance comes back through EC2's automatic recovery, where the instance type offers it. That is checked when step 2 is built.
  - **A worker that runs but no longer polls** is caught two ways:
    - The poll loop records when its last poll ended. The process reports itself unhealthy when none has ended for 90 seconds, longer than a poll (20 seconds) plus a job (60). Whatever runs the processes restarts an unhealthy one.
    - From outside, the alarm on the age of the oldest message catches a worker that is down or stuck (the Telemetry and alerts block).
- **Scheduler** sends time-based work, the hourly sweep first, as messages to a queue the worker reads.

## Sharing one instance

- **Memory and CPU.** Each process has its own memory limit, so one can't starve the other. The worker holds at most 2 photos of up to 10 MB each, plus their encoded copies for Bedrock.
- **Database connections.**
  - **What Neon allows.** Neon's pooled endpoint is PgBouncer in transaction mode. It takes up to 10,000 client connections, but keeps a pool per user and database, each of at most 0.9 × `max_connections`. At our fixed 0.25 CU, `max_connections` is 112, with 7 kept for Neon's superuser ([Neon, Connection pooling](https://neon.com/docs/connect/connection-pooling), updated 2026-11-14; an older copy of the page gives 104).
  - **What limits us** is therefore Postgres's own connections and the 1 GB of memory of a 0.25 CU compute, not the pooler.
  - **Caps per process, across all its roles:** 10 for `api`, 4 for `worker` (2 Details jobs, the sweep, one spare). Each module connects as its own role ([ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md)). If the implementation keeps a pool per role, the role pools of one process add up to its cap.
  - **The worker holds a connection only for its claim and its save.** The Bedrock request runs outside any transaction, so a slow Bedrock holds no connection.
  - **The budget.** During a deploy, old and new processes may run together, so the total is 2 × (10 + 4) = 28. With the migrator and a console session, that is about 31, under a third of the 105 connections left after Neon's reserve. Memory use is checked in the measurements below.
- **One IAM role for the instance.** An instance profile gives the same role to every process on the instance:
  - **`api`** needs to put and get the account's photos (for presigned links and `complete`'s checks), delete photos, send to the Details queue, and read its own parameters.
  - **`worker`** needs to receive, delete and change the visibility of messages, send messages (the sweep), get and delete photos, call Bedrock on the named model only, and read its own parameters.
  - **The risk:** a bug in `api` could call Bedrock, and a bug in `worker` could sign an upload. Some limits hold either way:
    - every permission names its bucket, queue or model;
    - only IMDSv2 is allowed;
    - Bedrock's spending is bounded by its daily cap and the spending stop ([ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)).
  - **A role per process** needs ECS task roles or something like them. That choice is open for step 2 (below).
- **No AWS keys anywhere.** Credentials come only from the instance profile, never from the image, a file or the environment.
- **Logs carry ids only:** the account, the Item, the `uploadId`, the `readRunId` and the SQS message id. They never hold a photo, a presigned link, a token, a cookie or a Detail's value. Telemetry never holds anything in a Closet (HANDOFF §9).

## What the user sees

- **The Closet page shows each Item's state** (The local slice): uploading, from the browser's queue; being read; couldn't work out Details; or its Category.
- **Each Item shows its result as soon as its own reading is saved,** not when the batch ends.
  - While any Item is uploading or being read and the tab is visible, the page asks the API for states every 3 seconds.
  - After 10 minutes with something still pending, it slows to every 30 seconds. It stops when nothing is pending.
  - Pushing updates from the server is not planned. Revisit if polling's load or delay shows in the measurements.
- **The user keeps using the Closet** while photos are read. An Item without Details isn't suggested yet.
- **"Couldn't work out Details"** appears when the run ends failed. The user can't start a reading again: decided by the user on 2026-12-14. Only the developer does, through the runbook. Revisit if failed readings turn out to be more than rare.

## Assumptions to check, and the targets they are checked against

Each number is a proposal to be measured, not a result.

| Assumption | Target | Where it is measured |
|---|---|---|
| The API stays quick | p95 under 300 ms for Closet and Item requests, at the server, with the database awake. Suggestions within 3 seconds on 99% of mornings, Neon's wake included (HANDOFF §9). | Locally from milestone 9; on AWS in step 2 |
| One photo is read quickly | Details saved within 30 seconds of `complete`, p95 | With real Bedrock from milestone 6; in full on AWS in step 2 |
| A batch shows its first result quickly | The first Item shows its Category within 40 seconds of the batch's first upload starting, p95 | Same |
| A batch is read in time | 20 photos read within 3 minutes, at 2 jobs at once. The setup yardstick allows 15 minutes for 10 Items, glance included (HANDOFF §9). | Same |
| The worker shares the instance well | With a batch of 20 being read, the API's p95 rises at most 20% over the API alone at the same request rate. CPU, memory and database connections are recorded. | On AWS in step 2, before the first user |
| A failure doesn't leave the user waiting | A reading that keeps failing shows "couldn't work out Details" within 10 minutes of its first claim, with no worker restart | Locally with the fake Bedrock, milestone 6 |

**How the targets are measured.** A number is compared with a target only when it was taken under these conditions. Anything else is recorded with its own conditions.
- **The machine:**
  - the chosen instance size (t4g.small to start), in Singapore, both processes running with their limits;
  - Neon at its fixed 0.25 CU, awake. Only the Suggestions target includes a wake.
- **The photos:** the 20 real photos of milestone 6, as the browser makes them: the 2048 px copy and the 512 px thumbnail. Their sizes in bytes, and the image tokens Bedrock reports, are recorded with the results.
- **The model:** the reader version in use. Today that is Claude Haiku 5.5 through the Global profile, on demand ([ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)).
- **The workloads:**
  - one photo at a time, 10 times;
  - one batch of 20, uploaded from the phone over Wi-Fi;
  - the API under a steady scripted load: a mix of Closet, Item and Today requests at the same rate in both runs, starting at 5 requests a second. It runs first alone, then during a batch of 20.
- **What each time covers:**
  - **the API:** at the server, from the reverse proxy receiving the request to its last byte. The phone's network is left out;
  - **a photo:** from `complete`'s commit to the Details' commit, from timestamps in Postgres;
  - **the first result:** from the batch's first upload starting to its first Category on screen, timed by the app in the browser. The phone's network is included;
  - **CPU, memory and database connections:** sampled every 10 seconds on the instance and from Neon.
- **The runs:** each workload 3 times, reporting p50, p95 and the worst. With 20 photos a p95 is close to the worst, and is read that way.
- **Local numbers** (milestone 9, LocalStack and the fake Bedrock) check the worker's own overhead and behaviour, not Bedrock's latency. Real Bedrock numbers come from the dev account from milestone 6, and the shared-instance comparison from AWS.

## Consequences

- **Amended:**
  - [ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md): the `jobs` Lambda function and its event source mapping become the worker above. Partial batch responses are replaced by deleting each message on success. The dev-only poller is dropped.
  - [ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md): "light for Lambda's cold start" no longer counts for Drizzle. Its other reasons stand.
  - [ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md):
    - the list of allowed services must let EC2 in, and drop what is no longer used;
    - the stop at US$12 must rise, because the instance alone costs more than that;
    - the worst-month estimate is redone.
  - [ADR 0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md): no aliases and no staging. Undo runs the previous image.
  - [ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md): the environment holds the instance and its network in place of Lambda and API Gateway. One public IPv4 address costs US$3.65 a month.
- **HANDOFF amended:** the 15-minute undo in §9 covers the previous healthy image, not Lambda versions.
- **New upkeep:** the instance's operating system is patched by us, by a runbook.
- **Tests that must exist,** in addition to ADR 0008's. They run locally with LocalStack, the fake Bedrock (which counts requests) and real Postgres:
  - two deliveries of the same message at once: one claim, one Bedrock request, one result;
  - the worker killed after Bedrock answers but before the commit: one result, and exactly one more Bedrock request;
  - the worker killed after the commit but before the delete: no further Bedrock request;
  - the Item deleted while it is being read: nothing written, nothing failed;
  - Bedrock slow or failing every time: 5 requests, the run failed, the user's state shown, an alert raised;
  - `SIGTERM` during a job: no message is deleted before its job commits;
  - polling backs off while the queue can't be reached;
  - a message that arrives while its run is under a live lease is hidden, not deleted, and the run is claimed once the lease ends;
  - a poll loop that stops is reported unhealthy;
  - a message the worker can't parse reaches the DLQ after 10 receives.
- **Where each of the worker's duties is built and checked.** Lambda's event source mapping did some of these; the others any design needs. Each milestone's tickets are written when it starts ([PLAN](../../PLAN.md)).

  | Duty | Built in | Checked by |
  |---|---|---|
  | Taking work: long polls, free slots only, waits after a failed poll | Milestone 5 | With both slots busy, no receive is made; with LocalStack stopped, polls back off and then resume |
  | Deleting a message only after the commit | Milestones 5 and 6 | Killed after the commit: the message comes back and is deleted, with no Bedrock request |
  | Keeping the process alive | Milestone 5 (the health signal); step 2 (restarts, the instance's recovery) | A frozen poll loop turns unhealthy; milestone 9 kills the worker mid-batch; on AWS the process is killed and the instance rebooted mid-batch, and every photo is still read |
  | Stopping cleanly | Milestone 5 | `SIGTERM` mid-job deletes no message before its commit; on AWS, a deploy during a batch |
  | Jobs at once | Milestone 5 (per-queue limits); step 2 (a memory limit per process) | The fake Bedrock records the most requests in flight: never over 2, with 10 messages waiting |
  | Each reading done once | Milestone 6 | Two deliveries at once: one claim, one Bedrock request; both crash tests |
  | Visibility timeout and lease | Milestone 6 (time limits, the hide on a live lease, retry delays); step 2 (queue settings in Terraform) | Bedrock hanging: the job is cut at 60 seconds, the attempt counts, the message returns after its delay; a message arriving during a live lease is not deleted |
  | Retries, the DLQ and the user's state | Milestone 6 (kinds of outcome, attempts, the failed state); milestone 5 (the DLQ and redrive policy in Compose); step 2 (Terraform); the Telemetry and alerts block (the DLQ alarm); the runbook (reopening) | Bedrock failing every time: 5 requests, the failed state shown; an unparseable message in the DLQ after 10 receives; on AWS, the DLQ alarm fires |
  | Capacity | No ticket: the starting limits and the revisit triggers here | Milestone 9's local timings; step 2's shared-load comparison |
- **Checked on AWS, not locally:** IAM permissions, the instance's restart and recovery, and the shared-load comparison above. With no `staging` (DD-11), these run on `prod` before the first user starts, or on a temporary environment. Which one is decided when step 2 is planned again.
- **Watched, once telemetry is built** (the Telemetry and alerts block):
  - per queue: the age of the oldest message, the number of visible messages, and any message in the DLQ;
  - Bedrock: throttled requests, and requests per reading run;
  - the instance: CPU, memory and database connections;
  - the worker: its health signal.
- **Open at implementation,** found on 2026-12-15 while the upload was explained to the user, who asked for them to be recorded. The agent asks the user before building each part, starting from the recommendation.
  1. **How the 10 MB limit is enforced** (milestone 3). [ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md) says the presigned PUT is signed for at most 10 MB, but not how. So far the slot request carries only the `uploadId`, and Closet never sees the file.
     - Recommended: the slot request also carries each file's size. Closet refuses a file over 10 MB, and signs `Content-Length` into each link, so S3 takes exactly that many bytes. `complete` checks each object's size again with HeadObject, as the last check, like the GPS check. Check on LocalStack and on S3 that the signature really binds `Content-Length`. If it doesn't, the fallback is a presigned POST with a `content-length-range` condition ([S3: POST policy](https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-HTTPPOSTConstructPolicy.html)), with the write-once condition checked again there.
     - Left because it changes only the slot's request and the link's signed headers, both built in milestone 3.
  2. **When the sweep removes an Item that never got its photo** (milestone 5). ADR 0008 removes it after 24 hours. Counted from the Item's creation, a link issued just before the 24 hours lets a PUT land after the Item is gone. That leaves an orphan object, and a `complete` that finds no Item.
     - Recommended: count the 24 hours from the last link issued for the Item, which the slot records. No live link can then outlast the Item.
     - Left because it is the sweep's rule, with no change to the upload contract.
  3. **Only one of the two files arrives** (milestone 5). The photo lands and the thumbnail never does, or the reverse, and the browser doesn't come back. `complete` needs both, so the Item can't move on, and a lone object can stay behind.
     - Recommended: the sweep treats the pair as one. An Item without both objects 24 hours after its last link (entry 2) is removed with whatever object it has. If the browser comes back later, it starts that photo again from its queue.
     - Left because it is the sweep's rule, with no change to the upload contract.
  4. **Deleting one Item while its PUT link is still live** (the Building the Closet block). Account deletion runs `forget` twice around a fence of an hour ([ADR 0013](0013-data-kept-ready-for-deletion.md)). Deleting a single Item has no such fence, so a PUT within the link's 15 minutes can land after the delete, as an orphan object.
     - Recommended: a second pass over the Item's key prefix once its last link has expired, as `forget`'s fence does for an account.
     - Left because deleting an Item is built in that block.
  5. **CORS on the photo bucket** (milestone 3, with The local slice, entry 6). [ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md)'s "no CORS" covers the API, which shares the web app's origin. The browser's PUT goes to S3's own host, another origin, so the browser first asks S3 whether the page may send it ([S3: CORS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/cors.html)).
     - Recommended: a CORS rule on the bucket that allows only the web app's origin, `PUT`, and the headers the upload sends, set in Terraform and in LocalStack's setup. Serving the storage host from the app's own origin would remove the need. That choice belongs to The local slice's entry 6.
     - Left because it is bucket configuration, decided with the storage host.
  6. **What happens when `complete` refuses a photo for GPS** (milestone 3). The browser's canvas drops GPS ([ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md)), so only a broken or old page could send one. `complete` refuses and deletes the photo (The local slice, the journey through the modules). Nothing says what the page shows, or what happens to the Item, which would otherwise wait 24 hours for the sweep.
     - Recommended: `complete` answers with the reason. The page shows the photo as turned away, with that reason, as for a photo that isn't clothing (HANDOFF §3.4), and drops it from its queue. Closet removes the Item at once, in the same request, with both of its files. The sweep's `complete` logic does the same.
     - Left because it is the shape of one answer from `complete`, built in milestone 3.
- **Open when step 2 is planned again,** at the gate between milestones 9 and 10. None of them changes what step 1 builds.
  1. **Instance size.** Starting recommendation: t4g.small (2 GB), measured against t4g.micro once both processes run.
  2. **How requests reach the instance, with TLS.** Starting recommendation: a reverse proxy on the instance, with no ALB, because an ALB costs about US$26 a month.
  3. **How the two processes are run, deployed and rolled back.** The recommendation is to weigh ECS on EC2 first, because it brings four things at no charge beyond the instance:
     - a role per task;
     - restarts;
     - a stop timeout for each container;
     - rolling deploys that undo themselves.

     The alternative is Docker Compose on the instance, run by a deploy script.

     **2026-12-15, two points for this entry,** found while the upload was explained to the user, who asked for them to be recorded. The user also asked to be reminded of health checks when the build starts ([DESIGN](../../DESIGN.md), milestone 1).
     - **Restarting an unhealthy process.** The worker's health signal above assumes that whatever runs the processes restarts an unhealthy one.
       - ECS does: a service replaces a task whose container health check fails ([ECS: container health checks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/healthcheck.html)).
       - Docker alone doesn't. Its restart policy restarts a container that exited, and a container marked unhealthy keeps running ([Docker: restart policies](https://docs.docker.com/reference/cli/docker/container/run/), [Dockerfile `HEALTHCHECK`](https://docs.docker.com/reference/dockerfile/)). With Docker Compose, the process must exit by itself when it finds itself frozen, or another tool must restart it.
     - **The API's health checks.** Starting recommendation:
       - **Liveness, checked all the time:** the process answers HTTP. It never touches Postgres, so an outage at Neon doesn't restart every process in a loop.
       - **Readiness, checked only at start and during a deploy:** the configuration is loaded, and one connection to Postgres has succeeded. A deploy sends requests to the new process, and records its release as healthy, only once it is ready.
       - **Why readiness isn't checked all the time:** with one API there is nowhere else to send requests, so "not ready" only turns the app's 500 into the proxy's 503. And a probe that queries Postgres every few seconds keeps Neon from sleeping, the cost [ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md) avoids.
       - **Revisit when** two or more API processes sit behind a load balancer.
       - The worker needs no readiness check: nothing sends it requests.
  4. **The new spending stop:** its amount, and what it denies without taking the Closet offline.
- **Revisit when** any one of these holds:
  - the API misses its target because of the worker. The check: the API's p95 recovers when the worker is paused. Then move the worker to its own instance or to Lambda;
  - the queue's oldest message stays older than a few minutes after concurrency was tuned. Same move;
  - Bedrock throttles. Then check its quota and the request rate before adding workers;
  - looking after the instance costs more time than it saves;
  - cost becomes a hard limit again.
