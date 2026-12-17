# Plan

The roadmap from the start of the build to the end of step 2: milestones in order, each with what it builds, when it's done, and a three-point estimate. It lists no tasks. At each milestone's start, `/to-tickets` cuts its build items into GitHub issues, foundation first, only as far as can be seen.

The estimates were made in the design phase (the user, 2026-12-11). Step 1 was redone on 2026-12-14 for ADRs 0019–0021 and design debt DD-11: a web app, the backend on EC2, LocalStack locally, and no `staging`. Milestones 4, 5, 6 and 9 were then widened the same day for the worker's details in ADR 0020. Later that day each milestone took the hours of the design documents it writes. The overview sent to the mentor on 2026-12-14 is a dated copy of steps 1–2 taken from this file; where they differ, this file is newer.

## How the estimates work

- **Focused hours:** time at the computer on the project, waiting on the agent included. Time away while the agent runs alone doesn't count. A week is 44 hours.
- **Count, compute, judge** (McConnell, *Software Estimation*, ch. 7):
  - The tickets are counted from each milestone's build items, cut as tracer bullets: best / likely / worst.
  - A ticket takes 2 / 4 / 8 hours. The developer's review with teach-back is 0.5 / 1.25 / 2.5 of that.
  - Each milestone adds fixed hours for reconciling, acceptance and runbooks: 1 / 2 / 4 unless stated.
  - Each design document a milestone writes, at its start and before its tickets are cut, adds 1 / 1.5 / 2 hours to its fixed hours (the user, 2026-12-14). The milestones and blocks that write one name it.
  - Known risks are priced into the worst case, each named with its milestone.
- **Expected value:** `(best + 4 × likely + worst) / 6` (PERT), with σ = (worst − best) / 6.
- **Totals:** the sum of the expected values, and an 85% figure: the expected total + 1σ, where σ total = √Σσ². The sums of best and worst are shown only as the two extremes.
- **Estimated again** at each milestone's acceptance, from the actual hours per ticket, which the developer keeps in `.local/hours.md` on their computer (`docs/worklog.md`). The two large redos come at the design check after milestone 9 and at the Reshape after step 2.
- **Actual hours** are filled in when each milestone is accepted: the agent adds up its tickets' hours and writes the total (the user, 2026-12-17).

## At a glance

| Milestone | Tickets | Best | Likely | Worst | Expected | Actual |
|---|---|---|---|---|---|---|
| Before 1: setup | — | 4 | 7 | 14 | 8 | |
| 1. Project skeleton | 4 / 5 / 7 | 12 | 26.5 | 66 | 31 | |
| 2. Sign-in | 3 / 4 / 6 | 8 | 19.5 | 66 | 25 | |
| 3. Photo upload (backend) | 3 / 4 / 6 | 8 | 19.5 | 60 | 24 | |
| 4. Upload queue (phone) | 3 / 4 / 6 | 7 | 18 | 56 | 22 | |
| 5. Background jobs | 2 / 3 / 5 | 5 | 14 | 44 | 18 | |
| 6. Reading photos | 4 / 5 / 8 | 15 | 30.5 | 82 | 36 | |
| 7. Outfit rules | 2 / 3 / 5 | 6 | 15.5 | 46 | 19 | |
| 8. Today screen | 3 / 4 / 6 | 8 | 19.5 | 54 | 23 | |
| 9. Local sign-off | 1 / 2 / 4 | 13 | 25 | 56 | 28 | |
| Between 9 and 10: design check | — | 8 | 15 | 30 | 16 | |
| Step 2: online (stand-in, below) | 17 / 23 / 35 | 44 | 112 | 320 | 136 | |

**Totals,** in hours (weeks):

| Span | Best | Expected | 85% | Worst |
|---|---|---|---|---|
| Steps 1–2: setup to the end of step 2 | 138 (3.1) | 387 (8.8) | 419 (9.5) | 894 (20.3) |

The totals keep the figures worked out from the earlier milestones 10–15, row by row, so the 85% figure is unchanged.

## Before 1: setup

- **Build:** the one-time accounts and tools, in order, each with its check: the private GitHub repository; the development Google Cloud project with its Web client; a LocalStack account with a personal and a CI auth token; the README; `/setup-matt-pocock-skills`, run just before milestone 1 is cut because it turns the start-of-build line off (the user, 2026-12-14); then the first milestone cut into tickets. AWS waits until milestone 6.
- **Runbook:** `docs/runbooks/start-the-build.md`. The steps aren't repeated here.
- **Estimate:** 4 / 7 / 14 hours, expected 8.
- **Actual:**

## Step 1: local

### 1. Project skeleton

- **Build:** an empty NestJS backend and a React + Vite web app, opened in the phone's browser over Wi-Fi, Postgres in Docker, and CI running every check on each pull request.
- **Parts:** web app, backend, Postgres, Docker Compose, GitHub Actions
- **Done:** the phone's browser shows a reply from the backend; CI is green.
- **Design documents:** `app.md`, `platform.md` and `testing.md`, written at the milestone's start.
- **Estimate:** 4 / 5 / 7 tickets; 12 / 26.5 / 66 hours, expected 31.
- **Actual:**

### 2. Sign-in

- **Build:** Google sign-in in the browser; the backend turns it into an account and a session cookie that lasts across reloads.
- **Parts:** web app (sign-in page), Identity (Better Auth), Postgres roles, an HTTPS origin for the phone
- **Done:** sign in, reload, still signed in; sign-out ends the session; fake tokens rejected.
- **Design document:** `identity.md`, written at the milestone's start.
- **Estimate:** 3 / 4 / 6 tickets; 8 / 19.5 / 66 hours, expected 25.
- **Risks:** Better Auth's tables in Identity's schema fail the first check, so Identity checks Google's token itself (DD-3's fallback): +8 hours on the worst case. The HTTPS origin the phone needs for Google sign-in (ADR 0019): +4.
- **Actual:**

### 3. Photo upload (backend)

- **Build:** the backend hands out one-time upload links; the phone sends the photo straight to storage; the backend confirms it and rejects photos with GPS. Each account sees only its own rows.
- **Parts:** Closet, LocalStack (S3), Postgres RLS
- **Done:** tests show each photo stored once, GPS photos rejected, account A can't reach B's photos.
- **Design document:** `closet.md`, written at the milestone's start.
- **Estimate:** 3 / 4 / 6 tickets; 8 / 19.5 / 60 hours, expected 24.
- **Risks:** The pinned LocalStack image fails one of the upload's checks, which the design phase's research ran only on 4.14.0, so SeaweedFS replaces it (ADR 0021): +6.
- **Actual:**

### 4. Upload queue (phone)

- **Build:** pick many photos in the browser; the page shrinks them, strips metadata, makes a thumbnail, and uploads from a queue kept in IndexedDB that resumes when the page is opened again.
- **Parts:** web app (picker, queue, Closet page), Closet
- **Done:** 20 photos, phone locked mid-way, page opened again → exactly 20 Items, each shown uploading, then being read.
- **Estimate:** 3 / 4 / 6 tickets; 7 / 18 / 56 hours, expected 22.
- **Risks:** The browser hands over photos it can't draw, such as HEIC from the iPhone: +4.
- **Actual:**

### 5. Background jobs

- **Build:** a worker process that long-polls the job queue, takes only as many jobs as it has free slots, backs off when polling fails and stops cleanly on SIGTERM; an hourly cleanup that finishes or removes half-done uploads (ADR 0020).
- **Parts:** worker, LocalStack (SQS), Closet
- **Done:** a repeated message runs once; a half-done upload is finished by the cleanup; on SIGTERM no message is deleted before its job commits; polling backs off while the queue is down; a frozen poll loop turns unhealthy; an unparseable message reaches the DLQ after 10 receives.
- **Estimate:** 2 / 3 / 5 tickets; 5 / 14 / 44 hours, expected 18.
- **Actual:**

### 6. Reading photos

- **Build:** a job claims its reading run, reads the photo, calls Bedrock with a time limit, and saves the Details and the run's end in one transaction; passing errors retry with growing delays, up to 5 attempts; the Closet page shows each Item's state and refreshes while any is being read (ADR 0020).
- **Parts:** Item reading, worker, Bedrock (a dev AWS account set up here), Closet, web app (Closet and Item pages)
- **Done:** 20 real photos each show a category and colour; never more than 5 Bedrock calls per run; ADR 0020's crash and race tests pass, with Bedrock calls counted; a message arriving while its run is leased is not deleted; an Item deleted while being read stays deleted; the cost of the 20 reported, with the first real Bedrock timings.
- **Design document:** `item-reading.md`, written at the milestone's start.
- **Estimate:** 4 / 5 / 8 tickets; 15 / 30.5 / 82 hours, expected 36.
- **Risks:** The fake Bedrock, which counts requests, and its recording script are counted in the fixed hours: 3 / 4 / 6 more. So is setting up AWS, first needed here: the Organization, a dev account with Bedrock's retention set to `none`, SSO and a budget, 2 / 3 / 6 more. The user can't retry a failed reading (decided 2026-12-14), so no ticket is planned for it.
- **Actual:**

### 7. Outfit rules

- **Build:** the rules for which pieces make an outfit and which clash, and a fast random pick of three good outfits.
- **Parts:** Outfit rules (pure code, no database)
- **Done:** rule tests pass; picking from 300 items under 100 ms.
- **Design document:** `outfit-rules.md`, written at the milestone's start.
- **Estimate:** 2 / 3 / 5 tickets; 6 / 15.5 / 46 hours, expected 19.
- **Actual:**

### 8. Today screen

- **Build:** today's three suggestions, kept for the day and replaced only where the closet changes; "7 of 10" until there are enough clothes.
- **Parts:** Daily Outfits, Outfit rules, Closet, web app (Today page)
- **Done:** the same three on reopening; deleting a piece replaces only its outfit; two requests at once make one set.
- **Design document:** `daily-outfits.md`, written at the milestone's start.
- **Estimate:** 3 / 4 / 6 tickets; 8 / 19.5 / 54 hours, expected 23.
- **Actual:**

### 9. Local sign-off

- **Build:** nothing new: run the whole journey in the phone's browser and from a fresh clone, kill the worker mid-batch, and audit the tests.
- **Parts:** everything above
- **Done:** the journey works with 20 photos; with the worker killed and restarted mid-batch, every photo still gets its Details; a fresh clone starts from the README alone; the test audit is done; the first local timings are recorded against ADR 0020's targets.
- **Estimate:** 1 / 2 / 4 tickets; 13 / 25 / 56 hours, expected 28.
- **Risks:** The flow test over the whole journey (4–8 hours), a red run for each check that keeps a promise (3–5), the test audit (1–2), and the worker killed mid-batch with the first timings (1–4) are counted in the fixed hours.
- **Actual:**

### Step 1's acceptance

The local slice is accepted at milestone 9's end when all of these hold (the design phase's acceptance, rewritten for ADRs 0019–0021):

1. **The journey runs in the browser of the developer's real phone** over Wi-Fi, with real Google and real Bedrock, from an empty Closet to three Suggestions:
   - about 20 photos;
   - the screen locked or the browser switched during the upload, and on returning every photo arrives exactly once.
2. **A manual GPS check:** a photo carrying GPS is picked, and the object read from LocalStack's S3 with exiftool holds no location.
3. **The automated checks:** every check `docs/design/testing.md` places in the pull-request checks is green on `main`.
4. **A fresh clone** comes up with the commands in the repo and only the listed prerequisites. It comes up again after its volumes are deleted.
5. **Decision records:** an ADR for each significant technology choice, written when it is made.
6. **Open at implementation:** every entry the slice touches was asked of the user and recorded.
7. **Review:** a learning note per ticket, the developer can explain every part, and `test-proof-debt-audit` has run over the slice's tests.

What the slice builds in each module, and its six screens, are in the design documents, and until milestone 1 writes them, in [`docs/design/carried-over.md`](docs/design/carried-over.md).

## Between 9 and 10: design check

- **Build:** the map "After the local slice" ([`docs/design/carried-over.md`](docs/design/carried-over.md#the-design-check-between-milestones-9-and-10)): the shape check (HANDOFF §11.5 point 4), telemetry and consent, each with an ADR, and step 2 planned again. Then every later estimate is redone from the hours the worklog shows.
- **Estimate:** 8 / 15 / 30 hours, expected 16.
- **Actual:**

## Step 2: online

> **To be planned again** at the design check between milestones 9 and 10. The design phase's milestones 10–15 were built around Lambda, `staging` and EAS. ADR 0020 moves the backend to EC2, ADR 0019 removes EAS and the APK, and design debt DD-11 removes `staging`, so those milestones no longer hold, and their estimate only stands in.

It will cover (ADR 0020, and the overview for the mentor, 2026-12-14):

- Terraform for the instance, its network, its role, and the queues with their dead-letter queues;
- how the two processes are run, deployed, stopped and rolled back, with ECS on EC2 weighed first;
- the instance's restart and recovery, and IAM permissions, checked on AWS;
- the timings and the shared-load comparison against ADR 0020's targets, on `prod` before the first user starts, or on a temporary environment;
- the new spending stop;
- the GPS test in the browser, with Playwright;
- a rebuild drill from Terraform and the runbook alone.

What the design check decides first, and the entries it takes, are in [`docs/design/carried-over.md`](docs/design/carried-over.md#the-design-check-between-milestones-9-and-10).

- **Estimate, until then:** the earlier estimate of milestones 10–15 stands in: 17 / 23 / 35 tickets; 44 / 112 / 320 hours, expected 136. With the design check, 152 hours (3.4 weeks).
- **Actual:**

## After step 2

- **The Reshape** (HANDOFF §11.4): the macro design redrawn from what steps 1–2 taught, and the plan for the rest made again. Estimate: 4 / 8 / 16 hours, expected 9.
- **Then the blocks before the first user,** which the design phase sketched: Weather, the iPhone, Telemetry and alerts, Measurement, Sign-up and consent, Building the Closet, Choosing and wearing, Messages, Account deletion, and Ready for the first user, followed by the first user's four weeks. Their scope and estimates stay with the design phase's history, outside this repository, and are planned at the Reshape.
