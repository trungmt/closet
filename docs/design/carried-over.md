# Carried over from the design phase

Every decision and every "Open at implementation" entry that the design phase left for the build, and that no ADR, `DESIGN.md` or `PLAN.md` holds, sorted by the design document that will take it. Nothing here is a new decision. The design phase's tickets themselves stay outside this repository, with its history.

**How it is used** ([`AGENTS.md`](../../AGENTS.md), "At a milestone's start"):

- The agent writing a design document takes that document's section from here. Its decisions go into the document. Its open entries are gone through with the user, one at a time, and each answer replaces its entry in the document.
- The section is then deleted from this file, in the same pull request. The file is deleted when it is empty.
- An entry's tag names the milestone that asks it. Entries kept in an ADR are listed here only by a pointer, and stay in the ADR.

**Names used below.** A name in parentheses, such as "The Suggestion engine", "Testing strategy" or "The local slice", is one of the design phase's tickets; the text here holds what it decided. "Q7" and the like were its questions. The design phase called step 2 "the proof path", and HANDOFF still does.

**Changed after the design phase.** ADRs 0019 (a web app), 0020 (the backend on EC2) and 0021 (LocalStack), and design debt DD-11 (no `staging`), came after most of these decisions. Where a passage below was written for Expo, Lambda, SeaweedFS, ElasticMQ or `staging`, it already follows those ADRs, and a **Now** note says what changed. ADRs 0019–0021 win over anything here that still disagrees.

Sections:
- [`app.md`](#appmd-the-web-app): the web app (milestone 1)
- [`platform.md`](#platformmd-the-backend-the-repository-and-the-local-environment): the backend, the repository and the local environment (milestone 1)
- [`testing.md`](#testingmd-what-the-tests-prove-and-where-they-run): what the tests prove (milestone 1)
- [`identity.md`](#identitymd): milestone 2
- [`closet.md`](#closetmd): milestones 3–5
- [`item-reading.md`](#item-readingmd): milestone 6
- [`outfit-rules.md`](#outfit-rulesmd): milestone 7
- [`daily-outfits.md`](#daily-outfitsmd): milestone 8
- [The design check](#the-design-check-between-milestones-9-and-10): between milestones 9 and 10, and step 2
- [Any milestone](#any-milestone)

## `app.md`: the web app

### Decided

**Screens and flow,** with no visual design (the local slice):

1. Sign in with Google. The first sign-in creates the Account.
2. Today:
   - "7 of 10" and the missing part, with Add photos;
   - from 10 Items, three Suggestions for today, Occasion Daily, flagged as missing the Weather;
   - the same note when 10 Items make no Outfit.
3. Closet: thumbnails, each with its state (uploading, from the page's queue; being read; couldn't work out Details; or its Category).
4. Item, read-only: the original photo and its Details.
5. Sign out, which wipes the browser's storage for Closet, the upload queue included (ADRs 0013 and 0019).
6. "Update required".

Everything else comes after the local slice (HANDOFF §11.5–§11.6).

**Photos:**

- Picked through the browser's file input, which opens the system photo picker, many at once (ADR 0019).
- The page re-encodes each photo through a canvas to about 2048 px, and makes a 512 px thumbnail, with no metadata (ADR 0019).
- Camera batch capture is a build item before the first user, after step 2, with two options: a camera screen that takes photo after photo, or the system camera opened once per photo.

**Uploads in the browser** (DD-10):

- A queue kept in the browser's IndexedDB, run while the page is open and resumed when it is opened again (ADR 0019).
- Every step is idempotent.
- The screen stays awake during a batch, through the Screen Wake Lock API where the browser offers it (ADR 0019).
- The sweep completes what the app never does.

**The API, as the app sees it:**

- REST with OpenAPI generated from code and committed, and a generated client;
- `X-App-Contract-Revision` on every request, and "update required" handled.

No `app-rev` tag exists yet, so oasdiff has nothing to compare until the proof path. The slice checks drift between the code and the committed spec.

> **Now:** ADR 0019: only a tab left open runs an older bundle, and the app answers "update required" by reloading. The per-bundle check is reshaped when step 2 is planned again.

### Open at implementation

- [ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md), Open at implementation: entry 3, what the browser hands over for an iPhone photo (milestone 4). Entries 1 and 2 are under [`identity.md`](#identitymd).

#### The app's libraries (milestone 1)

navigation, server state, and the store behind the upload queue.

- Recommended: the agent proposes, starting from Expo Router, TanStack Query and `expo-sqlite`. The queue's store gets an ADR (acceptance point 5).
- Left because they sit inside the app and can be replaced.
- **2026-12-14:** the app is React and Vite, and the queue's store is IndexedDB (ADR 0019). Routing and server state are still open, for milestone 1.

#### Caching on the phone (milestone 4)

- Recommended: no stored copy of the Closet or the day's set. An in-memory query cache, and pictures cached by photo id, all wiped at sign-out or when the session is refused.
- Left because adding a stored cache later is additive.

> **Now:** the phone here is the browser: an in-memory query cache, and pictures cached by photo id, wiped at sign-out or when the session is refused.

#### Keeping the screen awake, and signing out with uploads pending (milestone 4)

- Recommended: keep the screen awake while a batch uploads, and warn before signing out while the queue holds photos.
- Left because it is UI detail.
- **Settled in part, 2026-12-14:** ADR 0019 keeps the screen awake with the Screen Wake Lock API, where the browser offers it. Signing out with uploads pending is still open, for milestone 4.
- **2026-12-15, the queue and the account,** found while the upload was explained to the user, who asked for it to be recorded.
  - [ADR 0013](../adr/0013-data-kept-ready-for-deletion.md) wipes the device's data when its session ends or is refused. On the web, that is the browser's storage for Closet, the upload queue in IndexedDB included ([ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md)). So a session that ends mid-batch drops the photos still waiting. The person picks them again, and the sweep completes any Item whose files had already landed.
  - The wipe also keeps one account's queue from reaching another, as long as it runs before anyone else signs in on that browser. Nothing else ties a queue entry to its account, and the uniqueness rule is (account, uploadId). A wipe that runs late or fails would upload one person's photos into the next person's Closet, as new Items.
  - Recommended, as a guard beside the wipe: each queue entry records the account that made it, and the page uploads only the signed-in account's entries.

## `platform.md`: the backend, the repository and the local environment

### Decided

**Modules and boundaries** ([ADR 0009](../adr/0009-module-data-access-drizzle-roles-and-migrations.md)):

- Each part of the macro shape is one NestJS module in its own folder, calling the others in process through their interfaces, with dependencies in one direction.
- A small `shared` holds only what has no business rules: the account context, errors, configuration, the clock, telemetry.
- Three layers:
  1. an architecture test;
  2. dependency injection that exports only interfaces under tokens, with no global database client and no `forwardRef`;
  3. a Postgres role per module, proved by a "permission denied" test.
- Sources: NestJS's docs on modules, custom providers and circular dependencies; Kamil Grzybek's *Modular Monolith with DDD*.

**`shared`** (the local slice): the account context and the one helper that sets it transaction-locally, errors, configuration from the environment, the clock, and the one logger under the logging rule in [`DESIGN.md`](../../DESIGN.md).

**The platform history** (the local slice):

- the schemas;
- the module roles, which own no table and have no `BYPASSRLS`;
- the migrator and `closet_sweep`;
- default privileges, with the init script.

**Database** ([ADR 0006](../adr/0006-postgres-on-neon-over-the-standard-protocol.md)):

- Neon's Launch plan from step 2, through the pooled endpoint with the `pg` driver, small pools opened lazily per role, and retries for the wake-up.
- The local slice runs Postgres in Docker, at the same major version, with the same driver and roles.
- AWS's new-account credits pay small bills but drive no choice; the cap is reckoned at list price.

**Data access and migrations** ([ADR 0009](../adr/0009-module-data-access-drizzle-roles-and-migrations.md)):

- Drizzle, with each module's tables in its own `pgSchema`.
- A migration history per module, a platform history first (schemas, roles, default privileges), and a migrator role.
- SQL reviewed in the pull request, forward-only, expand-then-contract.
- Better Auth's tables in Identity's schema is the local slice's first check.

**The API** ([ADR 0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md)):

- REST, with OpenAPI generated from code and committed; a generated client; one pnpm repository.
- Problem Details for our endpoints, Better Auth's contract for its sign-in routes.
- `X-App-Contract-Revision` from the running JavaScript bundle, stored with its spec.
- oasdiff against every supported revision; removal only after the last revision using a field leaves support.
- An "update required" gate, handled from the first build that leaves the developer's machine.
- A flow test per revision: sign in through that bundle's Better Auth client with a test-key token, open the Closet, today's Suggestions, and "update required".
- A real Google sign-in when Better Auth is upgraded.

> **Now:** ADR 0019 puts the API under `/api` on the web app's origin, and only a tab left open runs an older bundle. How the per-revision checks run is reshaped when step 2 is planned again.

**The local environment**, rewritten from the local slice for ADRs 0019, 0020 and 0021 (ADR 0021 holds the detail):

- Docker Compose starts Postgres 18 (`postgres:18.7`) and LocalStack for S3 and SQS. The LocalStack image is pinned to a dated release and quits without `LOCALSTACK_AUTH_TOKEN`. Signature checks are on.
- **LocalStack's auth token** (the user, 2026-12-17):
  - On the developer's computer it lives in `~/.config/closet/localstack.env`, outside the repository and outside the shell's profile, so no other process inherits it. In CI it is the GitHub Actions secret `LOCALSTACK_AUTH_TOKEN` (the start-the-build runbook, step 3).
  - Only the LocalStack service receives it. The `api`, the `worker`, the web app, the package scripts and the other services never see it. Recommended: Compose's `env_file` on that one service, required, with CI writing the secret to a file only its job reads and pointing Compose at it.
  - A missing token stops `docker compose up` with a clear error before any service starts.
  - It is never printed or logged. Commands that print a container's environment, such as `docker compose config` and `docker inspect`, are kept out of scripts and CI.
  - Agents never open, print or edit the file.
  - **Proved locally and in CI at milestone 3's start,** where LocalStack first joins Compose, with ADR 0021's check of the pinned image: LocalStack reports its license activated, and S3 and SQS answer a basic round trip (an object written and read back, a message sent and received). Until then, a one-off run of the pinned image checks the personal token (the user, 2026-12-17).
- The backend's two processes, `api` and `worker`, and the Vite dev server run on the host. Configuration comes from the environment.
- The S3 client uses `requestChecksumCalculation: "WHEN_REQUIRED"` everywhere.
- The worker reads LocalStack's SQS as it reads SQS in prod. There is no dev-only poller.
- Bedrock is called for real from the developer's computer, through SSO, in an AWS account whose retention is `none`. Which account is ADR 0021's entry 1, at milestone 6.
- The phone's browser opens the Vite dev server over Wi-Fi. Google sign-in there needs an HTTPS origin (ADR 0019, entry 1, milestone 2).
- The setup before milestone 1 is `docs/runbooks/start-the-build.md`. AWS waits until milestone 6, and no Android tools are needed.

> **Now:** the design phase had SeaweedFS, ElasticMQ, a dev-only poller, Metro and an Android debug build here (ADR 0018, superseded by ADR 0021).

### Open at implementation

#### Node's version (milestone 1)

- Recommended: Node 24 (`nodejs24.x`, deprecated on 30 April 2028), pinned on the host and in CI. `nodejs26.x` reached general availability only on 20 November 2026.
- Left because it is a one-line change.
- **2026-12-14:** the reason, Lambda's runtime, no longer holds (ADR 0020). Still open, for milestone 1.

#### The repository's layout, and "affected workspaces" (milestone 1)

- Recommended: pnpm workspaces with `pnpm --filter "...[origin/main]"` first. Turborepo or Nx only if that falls short, with an ADR.
- Left because it is tooling, with no product code or data.

#### Where the skill and templates live (milestone 1)

- Recommended: the `learning-note` skill in `.agents/skills/learning-note/`, which Codex scans, with a symlink at `.claude/skills/learning-note`. A pull request template carries the definition of done as a checklist. Labels: `reopen`, plus the setup's triage labels.
- Left because it is tooling, with no product code or data.
- **Answered with the user, 2026-12-14,** for the skill: `.agents/skills/learning-note/`, with a link at `.claude/skills/learning-note`. The pull request template isn't made yet.

#### How the developer times focused work (milestone 1)

- Recommended: any timer, with hours rounded to the quarter.
- Left because it is a personal tool.

#### Who records the actual hours in `PLAN.md` (milestone 1)

(milestone 1 onward).

- Recommended: the agent adds up the worklog's entries when each milestone is accepted, writes them under "Actual", and recomputes the remaining estimates.
- Left because it is bookkeeping and doesn't change the estimates.

#### Health checks (milestone 1, a reminder, not a question)

The user asked on 2026-12-15 to be reminded of health checks when the build starts. Go through them with the user: the worker's liveness is built in milestone 5 ([ADR 0020](../adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md), "Keeping the process alive"); the API's liveness and readiness are decided with ADR 0020's "Open when step 2 is planned again", entry 3, whose starting recommendation is written there.

#### Schemas and roles for modules not built yet (milestone 2 on)

- Recommended: the platform history adds each one when its module arrives.
- Left because it is an additive migration either way.

#### Seed data for development (milestone 4)

- Recommended: none at first. If repeated runs need a Closet, a script uploads sample photos through the real upload path.
- Left because it is dev tooling.

#### How the hourly sweep is started locally (milestone 5)

Found while this file was carried over (2026-12-15). In AWS, EventBridge Scheduler queues the sweep every hour. Locally, LocalStack starts only S3 and SQS, and ADR 0021 removed the dev-only poller that fired the sweep on a configured interval (ADR 0018). Nothing written down starts it now.
- Starting point: what ADR 0018 had, a configured interval in development, now sending the sweep's message to LocalStack's queue so the worker takes it as in prod. Tests start the sweep directly.
- Left because it is development tooling; the sweep itself is fixed by ADRs 0008 and 0020.

## `testing.md`: what the tests prove, and where they run

From the design phase's testing strategy. `docs/design/testing.md` takes it over at milestone 1. ADRs 0019, 0020 and 0021 changed its local tools and its jobs entry; the passages below follow them.

### Decided

1. **Each module's test surface**. These are the seams Matt Pocock's `tdd` asks to agree before writing tests, agreed here once for the slice.
   - **Identity:** through its interface and the HTTP guard, with real sessions from `testUtils` and ID tokens signed by a test key.
   - **Closet:** through its interface and the upload endpoints, with LocalStack's S3.
   - **Item reading:** through the worker's job handler, called with the message as the worker receives it. The worker's own tests (ADR 0020's "Tests that must exist") and the flow test go through LocalStack's SQS.
   - **Outfit rules:** in process, with no database.
   - **Daily Outfits:** through its interface.
   - **Across modules:** the isolation suite and the flow test, through HTTP.
   - **Below an interface:** unit tests only where logic is dense, at the agent's choice. One that repeats a test at the interface is deleted ("replace, don't layer", `codebase-design`).
   - **Why:** the promises that matter most (isolation, roles, claims) live in the database, where a mocked repository can't see them. Unit, integration and end-to-end tests all stay, weighted toward integration through module interfaces, as in Kent C. Dodds' testing trophy and Spotify's testing honeycomb.
2. **Real modules, fakes only at the edge**.
   - In a module's tests, every other module we write is the real one. Only outside services are faked: Bedrock, Google, and later Open-Meteo inside Weather. A fake sits where our code calls out, never between two of our modules (`tdd`'s `mocking.md`: "Don't mock your own classes/modules").
   - **Fixtures:** each module offers, through its own contract, fixtures that put its data in a state, for example Closet making Items with given Details. They run under the owner's role, so no module writes another's tables (ADR 0009). They load only in tests, and a test fails if any other configuration loads them.
   - **One composition root per process** (`api`, `worker`). Tests assemble the same root and change only the edges:
     - configuration: Bedrock's endpoint, storage and the queue;
     - providers: the clock, the random source and the test-key verifier.

     Each module still builds its own outside client (ADR 0009).
   - **Why:** a fake of our own module is a copy from memory. When the module changes, the copy doesn't, and the tests stay green over a real bug. Keeping such a fake honest needs a second suite run against both.
   - **The exception:** one of our modules that is itself slow, not because it calls out. Faking it then needs that second suite. None exists on the slice.
3. **The fake Bedrock is an HTTP server**. Item reading's real client points at it through configuration: the real SDK, `maxAttempts: 1` and the real timeout.
   - It counts the requests it receives. Each test scripts it: an answer, malformed text, throttling, a 5xx, or a delay past the timeout.
   - Its errors must be ones the SDK would retry. This is shown once with `maxAttempts: 3` giving three requests.
   - Its answers are recorded from real Bedrock, called from the developer's computer (ADR 0021), by a script, and recorded again when the model or the prompt changes. A recording keeps the text output, the model id and the date, never a photo.
   - **Why:** "at most 5 Bedrock requests per reading run" and "the SDK's retries off" are promises about requests reaching Bedrock. A fake above the SDK, at our own port or as a stub of `send()`, can't see the SDK's retries. If `maxAttempts` went back to its default of 3, such a test would stay green while Bedrock received up to 15 requests.
   - **Cost (assumed):** 3–6 focused hours in all, about 2–4 more than a fake at our own port.
   - **On the slice, what proves the fake still matches Bedrock:** the recording script and the manual journey with real Bedrock. A scheduled contract test belongs to After the local slice.
4. **The flow test covers the whole journey** (ADR 0007 amended). It runs in Node with the app's own API client:
   1. sign in with the test key;
   2. add about 10 photos through the app's upload queue, interrupted once and resumed from its store;
   3. reading through LocalStack's SQS, the worker and the fake Bedrock;
   4. the Closet;
   5. Today's three Suggestions;
   6. "update required".

   It checks that every photo arrives exactly once.
   - **The upload queue's logic imports no browser API.** Its store, file reading and page state are injected. The store has two adapters: IndexedDB in the browser (ADR 0019), and a store in Node for the tests.
   - **What it leaves to the manual journey:** what only the phone's browser does (the picker, re-encoding through the canvas, the screen locked).
   - **Why:** HANDOFF §11.5 point 2 asks for an automated test on every boundary the journey crosses. ADR 0007's flow skipped the upload and the reading, the two riskiest (idempotency, DD-10).
   - **Cost (assumed):** 4–8 focused hours.
5. **CI starts the same Docker Compose file** the developer uses (`docker compose up --wait`), not service containers declared again in the workflow (ADR 0021).
   - The environment is then described in one place (HANDOFF §10).
   - Every pull request re-proves the local slice's acceptance point 4 for the backend: a fresh clone, with no volumes, comes up.
6. **The local slice's pull-request checks**. "Red without" names the mechanism whose absence must turn the check red. `test-proof-debt-audit` uses this column at the slice's acceptance.

   | # | Check | What it proves | Red without | What it doesn't prove | From |
   |---|---|---|---|---|---|
   | 1 | Typecheck and lint, backend and app | the code builds | — | behaviour | — |
   | 2 | Architecture test | no import into another module's internals, no cycle; Better Auth only in Identity and the app's sign-in module; the Bedrock client only in Item reading; no module reads another's configuration keys; only the helper sets `app.account_id`; only the sweep uses `closet_sweep`; no `console`, and no logger but the one | each rule | SQL across schemas (row 5); deliberate misuse inside one process | ADRs 0005, 0009, 0012 |
   | 3 | Spec drift | the committed OpenAPI spec matches the code, and the app's generated client matches the spec | the generation step | compatibility with older bundles: oasdiff starts with the first `app-rev` tag, at the proof path | ADR 0007 |
   | 4 | Migrations from empty, with the init script | the one migrate command builds every schema; module roles own no table and have no `BYPASSRLS` | the init script's grants | Neon's own roles (step 2) | ADRs 0009, 0012, 0021 |
   | 5 | Role test | each module role gets `permission denied` on every other schema | per-schema grants | misuse inside one process | ADR 0009 |
   | 6 | RLS catalog test and per-role RLS tests | every per-account table has RLS enabled and forced, with its policy; A's context can't read or write B's rows; with no context nothing is visible | the policy, `FORCE` | a context set deliberately from the request (row 2 and review) | ADR 0012 |
   | 7 | Forget test | Identity, Closet and Daily Outfits leave nothing of the account in their schemas or under its prefix | `forget` | the two passes and their fence, built before the first user | ADR 0013 |
   | 8 | Identity | ID tokens with the wrong audience or issuer, expired or forged, are refused; the name, picture and provider tokens are never stored; `testUtils`, the test-key verifier and the module fixtures fail any configuration but the tests' | each check | real Google, tried by hand on the phone | ADRs 0005, 0007 |
   | 9 | The upload, against LocalStack's S3 | 300 New Items a day and 10 MB per PUT; a second PUT to a slot gets 412; a PUT without its signed header and an expired link are refused; `complete` checks both objects and records the ETag; a photo carrying GPS is refused and deleted; `complete` again changes nothing; the upload sweep completes an abandoned upload and removes an Item with no photo after 24 hours | the signed `If-None-Match`, the GPS check, idempotency | real S3's handling of checksums, and the anonymous read, which LocalStack serves even with signature checks on (both on AWS in step 2, ADR 0021) | ADRs 0008, 0012, 0021 |
   | 10 | Jobs, through the worker with LocalStack's SQS and the HTTP fake Bedrock | a timeout on the fifth attempt ends failed, with no sixth request; a redelivered message is processed once; at most 5 requests reach Bedrock per reading run; the race between an old run and the reopen's new run; a correction kept through a run; the daily Bedrock count stops calls; and every test in ADR 0020's "Tests that must exist" (two deliveries at once, the two crash tests, an Item deleted while read, `SIGTERM`, back-off, a message during a live lease, a frozen poll loop, the DLQ after 10 receives) | the claim, the lease, `maxAttempts: 1`, the count, delete-after-commit, the health signal | IAM, the instance's restart and recovery, and the shared load (on AWS, step 2, ADR 0020) | ADRs 0008, 0010, 0020 |
   | 12 | Outfit rules | the golden tests, the oracle test, the property tests, and the 300-Item benchmark under 100 ms | the rules, the draw, the algorithm's bound | the time on the instance | The Suggestion engine |
   | 13 | Daily Outfits, with the real Closet and Outfit rules | the first read makes one set; the starting rule ("7 of 10" and the missing part); the note when 10 Items make no Outfit; replacement when an Item changed or was deleted; a release that only changes rule versions replaces nothing; two first reads make one set; two reads that see the same change replace once | the lock on the day, the revision check | Swap, the Occasion change and the Weather, which aren't on the slice | The Suggestion engine |
   | 14 | The isolation suite, through every endpoint | HANDOFF §11.5's cases of A against B; the listing test fails when an endpoint has no case | the account filter and RLS | the job handlers (rows 6 and 10 cover them through RLS) | HANDOFF §11.5, ADR 0012 |
   | 15 | The flow test | the whole journey, across every boundary it crosses; every photo arrives exactly once after the queue is interrupted | the wiring between modules, the queue's idempotency | the phone itself (the manual journey) | ADR 0007, amended |
   | 16 | The logging rule | the one logger accepts only ids, counts, durations and error kinds; nothing else logs (row 2) | the logger's closed set of fields | what a developer puts into an id field (review) | The local slice |
   | 17 | The supply chain | Dependabot's updates, grouped weekly; gitleaks finds no secret in the change | the scan | — | ADR 0005 |
   | 18 | The app | typecheck and lint; the browser's storage for Closet is wiped at sign-out and when the session is refused; "update required" reloads the page; the upload queue's own tests (resumed from its store, a 412 counted as done) | the wipe, the gate, the queue's states | the screens (the manual journey); the GPS test in a browser with Playwright (step 2) | ADRs 0007, 0013, 0019, DD-10 |

   - **Rules for every check:**
     - no AWS credentials;
     - no network beyond the Compose services; Google and Bedrock are faked;
     - no automatic retry of a failed test: a flaky test is a bug, fixed, or quarantined under the patch rule with a tech-debt entry;
     - no coverage gate: a percentage rewards tests that run code without asserting anything, and the "red without" column takes its place;
     - affected workspaces only (Platform and delivery).
   - **Not on the slice:**
     - **Screen tests:** the slice's six screens mostly show data and call logic tested elsewhere, and their visual design isn't set. They come when a screen gets logic of its own (Swap, Choice, correcting a Detail), preferably by moving that logic out of the screen and testing it in Node.
     - **The GPS end-to-end test:** a browser test with Playwright, in step 2 (ADR 0019).
     - **Mutation testing:** a later extension (point 9).
7. **Proving the proofs**. A check that keeps a promise is shown red with its mechanism missing in the pull request that adds it. This is `tdd`'s red step, and the output goes in the pull request's body.
   - The promise-keeping checks are isolation, RLS, roles, the architecture rules, `forget`, the claim and the 5-request limit, the upload's idempotency and the GPS check.
   - The red run happens on the agent's machine and is never pushed, so it costs no CI minutes and leaves no red commit. It takes about 10–20 minutes per check.
   - Together with the "red without" column and `test-proof-debt-audit` at the slice's acceptance (How agents and documents work during the build).
8. **Where the table lives**. A ticket is history that the build doesn't update, so the living copy is in the repository.
   - `docs/design/testing.md`, linked from `DESIGN.md`, holds:
     - the rules for every check;
     - points 1–5 and 7;
     - the stages;
     - the checks that cross modules (rows 1–6 and 14–17);
     - the later extensions.
   - Each module's design document lists its own tests (rows 7–13 and 18, split by module). Each test gets one line: what it proves, what turns it red, and what it doesn't prove.
   - Each test lives in one place. This replaces "pointing to this ticket's table" in the comment above.

> **Now:** row 11 (the dev poller's contract) is gone with the poller (ADR 0021), so the checks are numbered 1–10 and 12–18. "Eighteen checks" in the design phase means these seventeen.

9. **Later extensions** (design intent, not built):
   - **Mutation testing** with Stryker, starting with Outfit rules, which is pure and fast. It would run by hand or weekly, never in the pull-request checks. A mutant that survives shows code that could break with no test noticing, for example `attemptCount < 5` changed to `<= 5`. It is held back because each mutant reruns the tests (hours, with tests that touch the database) and because mutants that change no behaviour must be sorted out by hand. Revisit when `test-proof-debt-audit` finds proof debt.
   - **Screen tests,** when a screen gets logic of its own (point 6).

### Open at implementation

#### Keeping tests apart in the database (milestone 1)

- Recommended: one database per test worker, cloned from a template migrated once. Each test makes its own accounts. Tests are not wrapped in a transaction that rolls back, which would hide the transaction-local account context and break the race tests.
- Left because it is the tests' own layout, with no product code or data.

#### How the isolation suite lists every endpoint (milestone 3)

- Recommended: read the operations from the committed spec, table-driven, so each case is a request actually run, not a name. Better Auth's routes, outside the spec, are listed from its router.
- Left because HANDOFF §11.5 fixes the requirement; this is the mechanism inside the suite.

#### The photos tests use (milestone 3)

- Recommended: small generated JPEGs, one carrying GPS in its EXIF, committed to the repository. Never a real person's photo (ADR 0013: CI keeps no copy of a user's photo).
- Left because it is a fixture detail.

#### CI's time and GitHub Actions minutes (milestone 1)

- Recommended: aim for pull-request checks under 10 minutes, and measure the first runs.
- Assumptions behind the estimate:
  - about 8 minutes a run and 5 runs a ticket, so about 40 minutes a ticket;
  - 20–40 tickets a month, so 800–1,600 minutes.

  GitHub Free includes US$12 of compute a month for private repositories, about 2,000 minutes on the Linux 2-core runner at US$0.006 a minute. With no payment method, workflows are blocked once it is used up, not billed ([GitHub's billing docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). Dependabot's own jobs are free, but the checks on its pull requests count. If the minutes run short, cache the pnpm store and the Docker images before paying.
- Left because it is measured, not decided.

#### How faithful the fake Bedrock is (milestone 6)

- Recommended: it copies the request checks real Bedrock applies to the calls Item reading makes (the model id, the image's size and format), and a recording keeps no image and no request body.
- Left because it sits inside the test kit; point 3 fixes where the fake sits.

#### Time in tests (milestone 1)

- Recommended: short timeouts set through configuration, and `shared`'s clock injected. No `sleep`.
- Left because it is a test detail.

The race tests are an entry under [`daily-outfits.md`](#daily-outfitsmd).

**The agent's own** (no question needed): Jest or Vitest, the layout of test files, and the Node store behind the upload queue in tests.

**Left for the design check:** the stages after the local slice, the scheduled contract tests against Bedrock and the weather service, and whether a flow test on `prod` calls real Bedrock. See [The design check](#the-design-check-between-milestones-9-and-10).

## `identity.md`

Milestone 2. [ADR 0005](../adr/0005-sign-in-with-better-auth-and-native-id-tokens.md) and design debt DD-3 hold the decision; [ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md) moved the sign-in into the browser.

### Decided

**What the local slice builds:**

- Better Auth in Identity's schema; this is the slice's first check, with DD-3's fallback;
- Google's ID token, from Google's sign-in button in the browser (ADR 0019), turned into an Account, a (provider, `sub`) link and a database session;
- the guard, `testUtils` only in tests, and `forget`.

**The design phase's answer on identity and accounts,** points 1–9:

1. **The library:** Better Auth inside Identity, not a hosted service. Its tables sit in Identity's schema, and no other module reads them.
2. **Guards that keep the Account fixed and the verifier replaceable:**
   - The link keeps Google's `sub`.
   - Better Auth is imported only by Identity and by one sign-in module in the app, and an architecture test enforces it.
   - Defaults changed:
     - only the email and `sub` are kept;
     - no linking by email;
     - no provider tokens are written, which a test proves;
     - no IP address or user agent is stored.
   - Only the core is used: no cookie cache, no secondary storage and no extra plugins. `testUtils` loads only in tests.
   - The API guard is Identity's own, not the community NestJS module's global guard.
   - Dependency updates are automated in CI.
   - **The fallback** is a standard library checking Google's ID token behind the same interface (DD-3's original direction).
3. **Account and link:**
   - The Account has its own id. A link is (provider, `sub`), never the email, and nothing links or merges Accounts by email.
   - The MVP has one link per Account, with room for more. A link is added only by a signed-in user.
   - The email follows the latest sign-in.
   - The Operator's lookup by email is an internal Identity command and may find two Accounts.
4. **Proving the sign-in:**
   - **In the browser:** Google's sign-in button gives an ID token, and the page sends it to Identity once (ADR 0019).
   - **In Identity:** Better Auth checks the signature, issuer, audience (our client IDs) and expiry, then returns our session.
   - **What Google sends:** its sign-in always shares the name and picture. They are dropped before anything is stored.
   - **Origins:** the Web client lists the origins allowed to sign in (ADR 0021: `localhost` and the phone's HTTPS origin). The design phase registered Android signing keys here; ADR 0019 removed the Android client.
   - **Apple,** when it arrives, takes the same path.
5. **Sessions:**
   - Kept in Identity's database. The browser holds it in an httpOnly, Secure, first-party cookie that the page's JavaScript can never read (ADR 0019).
   - A session ends after 90 days without use, and is renewed at most once a day.
   - Deleting the Account ends every session at once.
6. **Sign-up and the 18+ check (DD-4):**
   - The first sign-in creates the Account.
   - **Before anything else,** the app shows the terms and privacy policy (accepted once, covering the Closet), the user's statement that they are 18 or older, and the optional purposes.
   - **Until those are accepted,** the guard refuses every call except accepting them, signing out and deleting.
   - Someone under 18 goes through the normal deletion.
   - No birth date is asked.
   - Identity runs the sign-up. Consent records the acceptance and never sees `sub`.
7. **Contact and language:**
   - Identity keeps the Account's email and the language last shown.
   - The app reports its language each time it opens (always English in the MVP).
   - Messages asks Identity when it sends.
   - Identity forgets last, after the deletion confirmation email is sent.
8. **Deletion:**
   - Deleting in the app needs a fresh sign-in.
   - No Google token is kept, so nothing can be revoked at Google from the server. The app signs out of Google on the phone, and the confirmation email says where to remove the connection.
   - **Apple:** Identity exchanges the fresh Apple sign-in's code and revokes through Apple's REST API at once, written by Identity since Better Auth lacks it. An Operator-started deletion can't revoke at Apple.
   - **Later change (2026-12-09, Data ownership, isolation and readiness for deletion, [ADR 0013](../adr/0013-data-kept-ready-for-deletion.md)):**
     - When deletion starts, Identity ends every session and also removes the sign-in link (provider, `sub`), keeping only the email and the language.
     - A new sign-in with the same Google account creates a fresh Account.
     - Identity still forgets last, after the confirmation email.
     - Identity is not under row-level security ([ADR 0012](../adr/0012-accounts-kept-apart-by-row-level-security.md)).
9. **What the isolation tests rely on:**
   - Accounts A and B come from `testUtils`, with real sessions and the real guard.
   - `testUtils` is loaded only in tests, and a test fails otherwise.
   - The ID-token check is tested with tokens signed by a test key. A wrong audience, wrong issuer, expired token or bad signature is turned away.
   - The guard turns away missing, expired and forged session tokens.
   - Real Google is tried by hand on the developer's phone, in its browser.

> **Now:** point 6 beyond "the first sign-in creates the Account" (the terms, the 18+ statement, the optional purposes and the guard that waits for them) is built in the Sign-up and consent block, after step 2. Point 8's deletion is built in the Account deletion block, after step 2; `forget` is built now (ADR 0013). Apple comes at the store release.

### Open at implementation

- [ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md), Open at implementation, entries 1 (an HTTPS origin for the phone) and 2 (Google's button or Better Auth's redirect flow), both at milestone 2. Their recommendations are in the ADR.

## `closet.md`

Milestones 3 (the upload), 4 (the queue in the browser) and 5 (background jobs and the sweep). ADRs [0008](../adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md), [0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md), [0012](../adr/0012-accounts-kept-apart-by-row-level-security.md), [0013](../adr/0013-data-kept-ready-for-deletion.md) and [0020](../adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md) hold the decisions; this is what they leave out.

### Decided

**What the local slice builds:**

- the upload slot (300 New Items a day per account; two presigned PUTs of at most 10 MB, signed with `If-None-Match: *`);
- `complete`, which checks both objects, records the ETag, and refuses and deletes a photo carrying GPS;
- Items and their revisions; write-once photos and thumbnails; worked-out Details with the reader version; reading runs and the failed state;
- presigned GET links;
- the sweep through `closet_sweep`, and the reopen command;
- which Details apply by part, decided on read;
- `forget`.

**Uploads** (from the backend's building blocks):

- The page re-encodes each photo through a canvas (about 2048 px on the long edge), which drops its metadata, GPS included (ADR 0019). The kept "original photo" is this copy, background and all.
- Three steps with one uploadId:
  1. ask for a slot: Closet creates the Item as uploading and returns a short-lived presigned PUT;
  2. upload with `If-None-Match: *` signed in; a 412 means "already uploaded";
  3. `complete`: Closet checks the object, records its ETag, checks for GPS, and in one transaction marks Details pending, then sends the job.
- The page calls `complete` again when it is opened again; the sweep completes what the app never does.
- An uploading Item is hidden from the Closet and from Suggestions.
- **Later change (2026-12-10, The Suggestion engine, [ADR 0008](../adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md) amended):** the page also makes a thumbnail (about 512 px), uploaded in the same three steps with its own presigned PUT. `complete` checks both objects. Closet keeps the thumbnail with its photo, written once and deleted with it, and Item reading never reads it. It is built in the local slice.
- S3 event notifications are not used.
- GPS:
  - An end-to-end test adds a photo carrying GPS and reads the bytes that reached storage. Since ADR 0019 it is a browser test with Playwright, emulating a phone, built in step 2.
  - The backend's check at `complete` deletes such a photo, refuses it with a reason, and alerts without logging coordinates.
  - The local slice keeps the backend's check with its test, plus a manual check with exiftool. The end-to-end test starts in step 2, where photos first leave the developer's computer.

**Photos** (from data ownership, isolation and deletion):

- a private bucket, with keys `{account}/{item}/{photo}`;
- presigned links from Closet after an RLS read: GET for 1 hour, PUT for 15 minutes;
- the app caches pictures by photo id.

**Deletion against background work:**

- Jobs write only into a row they claimed that still exists.
- Deletion runs every `forget` twice: once at once, and again after a fence of at least 1 hour (a PUT slot, a lease, a request's timeout).
- Then the confirmation email is sent, and Identity forgets last.

> **Now:** the two passes and their fence are built in the Account deletion block, after step 2. Jobs writing only into a claimed row that still exists, and `forget`, are built now.

**Which Details apply:** by part, applied by Closet on read (all parts: Color, Pattern, Material, Season, Style, Occasion; Fit: Top, Bottom, One-piece, Outerwear; Neckline and Sleeve length: Top, One-piece, Outerwear; Length: Top, Bottom, One-piece, Outerwear). The Length values beyond Knee are asked of the user when Item reading's prompt is written.

**A failed Item:** shown in the Closet with its photo and a visible "couldn't work out Details" state, out of Suggestions; no retry button; the developer is alerted and reopens; choosing Details by hand (after the proof path) starts no reading.

**The thumbnail:**

- The page makes a small rendition (about 512 px) beside the 2048 px copy, in the same upload.
- Closet keeps it with its photo, written once and deleted with it.
- Lists and Suggestions show it; Item reading never reads it.
- It is built in the local slice, so the upload contract is built once.

### Open at implementation

- [ADR 0020](../adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md), Open at implementation: entries 1 (the 10 MB limit), 5 (CORS on the photo bucket) and 6 (a photo refused for GPS) at milestone 3; entries 2 (when the sweep removes an Item that never got its photo) and 3 (only one of the two files arrives) at milestone 5. Entry 4 comes after step 2.
- [ADR 0021](../adr/0021-local-environment-on-localstack.md), Consequences: a check, not a question. The pinned LocalStack image passes the upload's checks before the upload is built on it (milestone 3). With it, locally and in CI, the auth token's license activation and a basic S3 and SQS round trip, under [`platform.md`](#platformmd-the-backend-the-repository-and-the-local-environment) (the user, 2026-12-17).
- How the hourly sweep is started locally (milestone 5): under [`platform.md`](#platformmd-the-backend-the-repository-and-the-local-environment).

#### The backend's address and the storage host the phone sees (milestone 3)

- Recommended: `EXPO_PUBLIC_API_URL`, and one storage endpoint setting that the phone can reach, used both for signing and for the backend's own calls. A second setting is added only if one can't serve both.
- Left because it is configuration only.
- **2026-12-14:** ADR 0019's single origin, with the API under `/api`, settles the backend's address. The storage host the phone sees is still open, for milestone 3.

#### An integrity checksum on presigned PUTs (milestone 3)

- Recommended: start with `WHEN_REQUIRED`. Later, the phone may send each photo's CRC32 with the slot request, signed into the link, so storage checks the bytes.
- Left because it would add an optional field to the slot request.
- **2026-12-15, a second reason,** found while the upload was explained to the user, who asked for it to be recorded. A bug in the page could send one Item's photo through another Item's links. A link pins the key, not the bytes, so storage takes it, and the second Item shows the first one's picture. A checksum signed into each link refuses those bytes. Its scope: it catches a mix-up between the slot request and the PUT, not one made before the slot request, such as the first photo's checksum sent for the second Item. Since [ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md), the browser sends the checksum, not the phone.

#### The reopen command (milestone 6)

- Recommended: a command in Closet's interface, run locally by a script. How it is started on `staging` and `prod` goes with the runbooks (How agents and documents work during the build).
- Left because the slice needs only the command and its race test.

> **Now:** there is no `staging` (DD-11). How the command is started in `prod` goes with the runbooks when step 2 is planned again.

## `item-reading.md`

Milestone 6. ADRs [0001](../adr/0001-hosted-model-and-rules-for-judgments.md), [0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md), [0011](../adr/0011-judgments-measured-on-our-own-labelled-sets.md) and [0020](../adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md) hold the decisions; this is the design phase's answer on judgments, for Item reading.

### Decided

**What the local slice builds:**

- one Bedrock client, the SDK's retries off, at most 5 requests per reading run, and the daily Bedrock count;
- only validated values kept, token counts recorded;
- a fake Bedrock in tests.

**From the answer on judgments:**

- **The common interface**: the Item's id, the id of the photo to read (the original for an Item, the cutout for a Candidate) and the Details in force. Photos are write-once; a new photo gets a new id. Every result carries the version that made it. No judgment assumes it runs in the background. A blank Detail never rules an Outfit out; Warmth uses the Category's default; an Item with no Category plays no part.
- **Item reading**:
  - In: the kept photo (re-encoded in the browser), the kind of photo, the corrected Details (left out of the first version's prompt).
  - Out: every Detail the photo shows from the fixed lists (blank when unsure), "several pieces", or a turn-away with a reason; a turn-away for "outside the Supported Categories" carries the Details it saw. Always with the reader version (model, prompt, value-list version).
  - A result is a verdict, never retried. Only a real error is an attempt; a value outside the lists is left blank.
- **Reading runs** (mechanism in ADR 0008):
  - A `readRunId` per run, started only by the upload, a backfill wave or the runbook's reopen; a correction never starts one.
  - At most 5 Bedrock requests per run; one request per claim with the SDK's `maxAttempts: 1`; a retry reuses the run's id.
  - The claim requires the run to be current, fewer than 5 attempts and no live lease. The write requires the run to be current and the claim held, and writes the worked-out value of every Detail, corrected ones included; corrections win on read.
  - Backfill: its own queue, low concurrency, a wave declared in the release that changes the reader and started after it passes measurement, a budget of 2 requests per Item; the assumptions behind US$0.12 per 300 Items are in ADR 0008.
  - Tests with a fake Bedrock and real Postgres, including the race between an old run and the reopen's new run, and a correction kept through a run.
- **The Bedrock boundary**: only the photo and the instructions go out, nothing that identifies the user; only validated values are kept, the raw answer neither kept nor logged. The route (in-Region, APAC, global) is chosen by the yardstick and cost, used only where retention `none` is confirmed for that route. Token counts per request are recorded, priced from a dated table, reported per measurement run and per backfill wave, and reconciled with the bill through cost tags.
- **Measurement** (ADR 0011):
  - Details: 8 in 10 with no Category or Color correction on 40–60 photos; per-Detail accuracy; repeatability at least 95%; out-of-list rate; cost per photo; a batch of 10 within about a minute. The first model is the cheapest allowed route that meets 8 in 10 and 95%.
  - Match: 200–300 Outfits drawn from that Closet, labelled by the developer against a written standard, at least 60 clashing in the scored part; wearable pass at least 95%; clash rejection as the baseline.
  - Warmth: about 20 reference cases from the standard tables, plus weather complaints in the weekly conversation.
  - Every release runs both sets; only a release that changes a version and does worse beyond the noise is blocked. Tuning part and scored part, about 1/3 and 2/3. The photo set lives in a private bucket.

> **Now:** the measurement sets, their runner and the backfill tooling are built in the Measurement block, after step 2. Recording the reader version on every result is built now.

- **On paper**: the cutout is its own interface, its adapter on the phone or inside Item reading; original and cutout are separate photos and Item reading reads the original. Likeness is its own stateless module over whole Items. "Several pieces" and the kind of photo leave room for seams 1 and 2.

### Open at implementation

- [ADR 0021](../adr/0021-local-environment-on-localstack.md), entry 1: which AWS account Bedrock is called in from the developer's computer (milestone 6).
- How faithful the fake Bedrock is (milestone 6): under [`testing.md`](#testingmd-what-the-tests-prove-and-where-they-run).

#### The starting Bedrock model and route (milestone 6)

- Recommended: the cheapest model whose route has retention `none` confirmed in ap-southeast-1 (Claude Haiku 5.5 or Amazon Nova Lite). It is recorded in `DESIGN.md` as the starting model. Its ADR comes when the measurement set chooses ([ADR 0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)).
- Left because the reader version is recorded and a backfill wave can replace it, so the slice's data doesn't change.

> **Now:** ADR 0020's targets assume Claude Haiku 5.5 through the Global cross-Region profile, used only where retention `none` is confirmed for that route.

#### The Length values beyond Knee (milestone 6)

Asked of the user when Item reading's prompt is written. The reference screenshot cuts off after Knee ([`docs/reference/item-details.md`](../reference/item-details.md)).

#### A turn-away or "several pieces" verdict, before turning a photo away is built (milestone 6)

- Recommended: Closet keeps the verdict as Item reading returns it. The Item shows with no Category, plays no part, and doesn't count toward 10.
- Left because it is display only; the data is fixed by ADR 0010.

## `outfit-rules.md`

Milestone 7. ADRs [0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) and [0011](../adr/0011-judgments-measured-on-our-own-labelled-sets.md) hold the interfaces and the measurement. The design phase put the first Match and Warmth, the search and the draw in the design documents, as two-way doors.

### Decided

**What the local slice builds:**

- the structure rules and the first Match, with its colour table;
- the good-enough set and the draw of three, for Occasion Daily with no forecast;
- versions;
- the golden, oracle and benchmark tests.

Warmth comes with Weather.

**From the answer on judgments:**

- **Outfit rules**: veto rules over the whole Outfit, no score, no threshold. Three questions: the good-enough set (to count and draw from), one Outfit's verdict with the rule that turned it down, and per-part counts with an Item or Candidate locked. It receives photo ids but reads no photo.
- **The first Match**, narrowed from the user's draft rules ([`docs/reference/outfit-rules-draft.md`](../reference/outfit-rules-draft.md)):
  1. loud colours whose hues clash, on Items worn next to each other, from a fixed table per Color value with a hand-reviewed list of clashing pairs; Denim counts as neutral, Colorful is never loud;
  2. an Item with only formal Styles beside one with only sporty Styles.

  Pattern, Material and Fit aren't looked at. Laundry, recently worn, season, rain, purpose, scores, top-K, diversity and reasons from that file were skipped; its rule versions, unit tests and golden tests were kept.
- **The first Warmth**: the UTCI clothing model through feels-like (1.49 clo at 0 °C, 0.72 at 20 °C, 0.20 at 60 °C); item clo from ASHRAE by Category, thin or thick by Season, adjusted for coverage; the ISO sum 0.161 + 0.835 × Σ; the base against the warmest hours, base plus Outerwear against the coolest; ±0.25 clo, tuned in the build.

> **Now:** Warmth, cold days and Outerwear required on a cold day are built with the Weather block, after step 2. The local slice runs with no forecast, so there is no cold day (HANDOFF §4.1).

**A later change to the same answer** (2026-12-10, ADR 0010 amended):

- **On a cold day, Outerwear is required.** A cold day is one whose coolest feels-like falls below a versioned threshold in Warmth's rule table. Its first value comes from the UTCI curve, tuned in the build.
  - On such a day the rule "without Outerwear the base suits both" no longer applies, so no base goes without Outerwear, however warm.
  - With no forecast there is no cold day.
- **Outfit rules' good-enough set also draws:** up to n Outfits, excluding given ones, with different Tops or One-pieces (Outerwear on a cold day) when possible, from a random source the caller passes in.

**From the answer on the Suggestion engine:** a day's Suggestions are worked out on every read, never stored as a whole set or prepared ahead. Outfit rules lists the Tops and One-pieces that make a good base, and works out the rest only for the one drawn.

- **The good-enough set**:
  - Never stored, and its Outfits are never all listed. No pair verdicts are cached.
  - Counting stops once it passes what the caller needs, so "prove these are all" stays exact on short days.
  - An oracle test checks the count and the draw against listing everything, on small generated Closets.
  - Fallback if the engine misses its budget on the instance: DD-1's lots of Items per part, with a full search on short days. A lot of 10 per part was weighed and not taken: a lot misses the only 2 warm coats among 36 Outerwear 51% of the time.
- **One Outfit**:
  - Shoes appear whenever at least one pair goes with the rest.
  - A cold day is one whose coolest feels-like falls below a versioned threshold in Warmth's rule table. Its first value comes from the UTCI curve, tuned in the build.
  - On a cold day Outerwear is required, even over a warm base. With no Outerwear that goes, the day shows nothing and the note names Outerwear.
  - With no forecast there is no cold day. Outerwear is ruled out by Warmth per Outfit, as before.
  - Two Outfits are the same when they hold the same Items.
- **The draw**:
  - It goes part by part. First the Top or One-piece (Outerwear first on a cold day), each with the same chance among those with an Outfit not yet shown. Then the Bottom, then Outerwear (even odds for with or without when the day allows both), then Shoes.
  - The three in a set have different Tops or One-pieces, and on a cold day different Outerwear, when the Closet allows.
  - It lives in Outfit rules' good-enough set, as "draw up to n, excluding these Outfits", with the random source passed in. Should I Buy reuses it.
  - A uniform draw over Outfits was rejected: at 300 Items, One-pieces came up in 0.5% of draws and Outfits without Outerwear in 3%, which is Acloset's "outerwear is always included".

**No ranking, and "prove these are all"** (from the macro shape):

- Both are kept (§3.3, §4.2, §4.4).
- Match is veto rules with no score, and trying every combination costs almost nothing with rules.
- A scored draw (a penalty for recent wear, a weighted random draw, diversity) is the direction for HANDOFF's later "ranking among good-enough Outfits". It is recorded on The Suggestion engine with its triggers.

### Open at implementation

#### The engine's budget (milestone 7)

: a benchmark in the pull-request checks, on a generated 300-Item Closet on the worst day (every Item carrying the Occasion, a day that allows Outerwear both ways), with the engine under 100 ms.

- It proves there is no algorithmic blow-up, not the time on Lambda.
- The 3-second target end to end is measured from the app (Telemetry that never holds a Closet).

> **Now:** "the time on Lambda" above means the time on the instance (ADR 0020). The 3-second target is measured once telemetry is built, a decision of the design check.

## `daily-outfits.md`

Milestone 8. ADR [0003](../adr/0003-check-revisions-on-read-not-events.md), ADR 0010 and design debts DD-6 and DD-8 hold the decisions; this is the rest of the design phase's answer on the Suggestion engine.

### Decided

**What the local slice builds:**

- the Day and its Suggestions in view, with their inputs;
- the revision check with replacement;
- the lock on the day;
- the starting rule ("7 of 10" and the missing part);
- `forget`.

It passes "no forecast", the product's real path for a day without one (§4.1), not a bridge.

**From the answer on the Suggestion engine:**

- **What Daily Outfits keeps**. This is direction; the implementation agent may merge or split the rows.
  - **Day,** per (account, date):
    - the date is the app's local date, from today to six days ahead;
    - the Occasion, Daily by default;
    - the set number, which rises with every new set: a Swap or an Occasion change.
  - **Suggestion in view,** per (account, date, place 1–3). A missing place is empty. Each holds:
    - the Item id for each part;
    - each Item's revision;
    - the feels-like range, or "no forecast";
    - the rule-set versions.
  - **Outfit shown this round,** per (account, date, Outfit): its Item ids.
  - Every row carries the account and sits under RLS. Days before today go at the next visit (DD-6), and `forget` removes them all. No photo or Detail is kept here.
  - **The day's Occasion** is the user's choice for that day. It filters the Items, shows with the day, and feeds the short-day note. It never goes to Messages, Should I Buy, Wear history or the figures.
  - **There is no going back** (DD-8). Changing the Occasion, and only that, deletes the day's set and its Outfits shown and draws a fresh round.
- **When**:
  - Every read of a day works the set out from scratch. The Occasion change runs that read in its own transaction.
  - The Morning reminder's job asks for today's status through the same read, which creates today's set if none exists.
  - Seam 10 holds by construction.
- **Replacing and filling**:
  - A Suggestion in view is rechecked, with the current rules, only when its own inputs change: an Item's revision, an Item deleted, an Item made Unavailable, the feels-like range, or whether there is a forecast. A new rule version alone keeps it.
  - When it fails, only that one is replaced, preferring an Outfit not shown this round, under the same rule on shared parts. With nothing to replace it, the place stays empty.
  - Every read of a day with an empty place tries to fill it.
  - The Swap is offered only while the day has more good-enough Outfits than are in view.
- **The local slice**:
  - It builds:
    - the set and the draw of three (Daily, no Weather);
    - the Day and its Suggestions in view;
    - the revision check with replacement;
    - the transaction lock;
    - the starting rule;
    - the golden, oracle and benchmark tests.
  - It doesn't build: Swap and its rounds, the Outfits shown, the Occasion change, Weather and cold days, the six days ahead, filling empty places, the short-day note and Unavailable. All of these come after the proof path (§11.6).

**Versions per set in view** (from the macro shape): a set keeps the rule-set versions it was judged with. A new rule set applies from the next Swap or the next day, so a release never replaces a Suggestion on its own (HANDOFF §4.2).

### Open at implementation

#### Several requests on one day (milestone 8)

:

- Recommended:
  - every read, Swap and Occasion change runs in one transaction that locks the Day row, created as "insert if absent";
  - a Swap names the set number it replaces, and a stale one changes nothing and returns the current state;
  - changing to the Occasion already in force does nothing.
- Tests:
  - two first reads at once make one set;
  - a repeated Swap advances once;
  - a repeated Occasion change redraws once;
  - two reads that see the same change replace once.

Testing strategy adds nothing to this entry; its race tests are the ones above.

#### The starting rule and the short part (milestone 8)

:

- Recommended:
  - only Items with a Category count toward 10; pending Items show as "being read", and failed ones don't count;
  - reaching 10 is kept per account as "Suggestions started".
- One rule for the start screen and the note. "Usable" means having a Category, plus, on a day, carrying its Occasion and not being Unavailable. Name whichever of Top, Bottom (a One-piece counts for both) and Outerwear on a cold day has the fewest usable Items, if that is fewer than three; otherwise "the Items left don't make more Outfits". Before the start, name only a part with none ("no Bottom yet").

#### Today's date (milestone 8)

- Recommended: the app sends its local date, and the backend accepts it only within a day of its own UTC date.
- Left because it is validation; the Day's key is fixed (The Suggestion engine).

## The design check (between milestones 9 and 10)

The local slice is accepted at milestone 9's end. The design check then works the second map of the design phase, "After the local slice", estimated in [`PLAN.md`](../../PLAN.md). Until it starts, the map and its three questions live here.

**When it starts:** the map becomes a GitHub issue labelled `wayfinder:map`, and its three questions become its sub-issues, labelled `wayfinder:grilling` (the `wayfinder` skill). This section is then deleted.

**What changed since these were written.** They were written for Lambda, `staging`, EAS and Expo's push. ADRs 0019 (a web app), 0020 (the backend on EC2) and 0021 (LocalStack), and DD-11 (no `staging`), changed those parts. Where a comment below names them, the ADRs win, and the comment is kept for its question, not for its mechanism. ADRs 0014–0017 hold the design phase's platform; ADR 0020 says which of their parts it replaces.

### The map: After the local slice

**Destination.** The decisions that step 2 and the first user's start still need:
- The one-way doors of HANDOFF §11.2 that the first map left: consent per optional purpose with its record, and telemetry that never holds a Closet. Each is decided, with an ADR.
- HANDOFF §11.5 point 4 is checked on paper before step 2.
- Step 2 is planned again, from ADR 0020's "Open when step 2 is planned again" and the other entries in this section.
- The later milestones in `PLAN.md` are estimated again from what the local slice taught.

The map is done when step 2 and the steps of HANDOFF §11.6 can be built without coming back for a design decision. This destination was sketched on 2026-12-10, and step 2 was added to it on 2026-12-14. Sharpen it with the user when this map starts.

**Notes:**
- **Its place in `PLAN.md`:** the gate "Between 9 and 10". When it ends, every later estimate is redone from the hours the worklog shows, and its decisions on telemetry and consent detail the blocks Telemetry and alerts and Sign-up and consent.
- **Which questions a ticket asks** (the user's rule, 2026-12-10, confirmed again when the map starts):
  - **Asked now:** only the questions that affect the estimates or the milestones.
  - **At the start:** list every question as usual, with a recommendation for each. Mark each one either "asked now" or "open at implementation", and grill only on the first kind.
  - **The rest go into the answer,** under their own heading "Open at implementation". Each entry has three parts: the question, the recommendation to start from, and why it was left.
  - **The implementation agent must ask the user** before building the part an entry covers.
  - Confirm with the user, at the start, what this map hurries toward (step 2 first?).
- **What else holds from the first map:** the domain is `GLOSSARY.md`; the way of working is `AGENTS.md`; easier-over-best choices go to `docs/design-debt.md`; the privacy baseline is HANDOFF §7 and §11.2 with DD-4 (a GDPR-style baseline, not a country's stricter rules); a design gives direction (macro shape, ownership, invariants), not code.

**Not yet specified:**
- **The cutout:** its interface is fixed ([ADR 0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)): a separate write-once photo, the original kept, Item reading always reading the original. Still open is its first adapter: in the browser or an outside service inside Item reading. It comes after step 2. Should I Buy's cutout of clothes off a person (seam 3) may need a garment-segmentation model, which is one of DD-1's revisit triggers.
- **Testing on `prod`:** the parts of `testing.md` that the local slice doesn't need:
  - the contract tests against Bedrock and the weather service;
  - the stage of each later test;
  - what LocalStack can't prove ([ADR 0021](../adr/0021-local-environment-on-localstack.md)): real S3's handling of checksums and anonymous reads;
  - what ADR 0020 checks on AWS: IAM, the instance's restart and recovery, and the shared load;
  - the GPS end-to-end test in a browser with Playwright (below);
  - whether a flow test on `prod` calls real Bedrock;
  - how each supported bundle's upload queue runs in the per-revision flow test ([ADR 0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md), amended), now that only a tab left open runs an older bundle (ADR 0019);
  - the scheduled check that the fake Bedrock's recordings still match real Bedrock.
- **Estimating again:** the later milestones in `PLAN.md`, with what the local slice taught.
- **Accepted states against every merge releasing:** HANDOFF §11.4 says only accepted states go into the automated release, while [ADR 0015](../adr/0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md) releases every merge to `main`, and ADR 0020 keeps one image released from CI.
  - The local slice has no release, so the two don't meet there. From step 2 on, a slice built over several pull requests would reach `prod` before its acceptance.
  - Starting direction: every merged pull request is a reviewed, green state. A slice's unfinished parts stay unreachable until the pull request that wires them. No feature flags, which would be transition layers.
- **The Reshape after step 2 (HANDOFF §11.4):** how the macro design is redrawn, and whether the user's own skills, kept outside this repository, join it: `architecture-premise-audit` (is the system built around the right archetype?), `ultra-review`, and `repo-refresh` to prune stale documents and tests.

**Out of scope:** Copy a Look, and trying the learned route (DD-1).

**No longer apply** (kept so the map reads as it was): ADR 0017's rollback rule for app releases (there is no app release, ADR 0019); Lambda's batching, concurrency and timeouts, and the event source mapping's settings (ADR 0020).

### Question: Telemetry that never holds a Closet

How does the developer learn that something broke before the first user says so, from telemetry that never holds a photo or anything in a Closet?

- What is collected (logs, metrics, traces), where it goes (CloudWatch, a hosted OpenTelemetry backend, error tracking), and that it is kept no longer than 30 days.
- Keeping Closet contents and account ties out (§7), enforced rather than hoped for: allow-lists, scrubbing, tests.
- The stated targets and their alerts, for example Suggestions within 3 seconds on 99% of mornings, or a batch's Details finishing.
- The "Help improve the app" figures (§9): a separate path, tied to the account only with consent, and deleted when consent is withdrawn.

A one-way door: gets an ADR.

**2026-12-08, from The macro shape (resolved):** telemetry is shared infrastructure, not a module, and never holds Closet contents. "Help improve the app" is its own module, Improvement figures: counts and times, only with consent, never which Items or Outfits.

**2026-12-09, from Backend building blocks (resolved, ADRs [0006](../adr/0006-postgres-on-neon-over-the-standard-protocol.md)–[0009](../adr/0009-module-data-access-drizzle-roles-and-migrations.md)):**
- **Alerts this needs:**
  - a message in any DLQ, at once, since a DLQ keeps it 14 days at most;
  - an Item whose Details are marked failed;
  - a job sent repeatedly without a result;
  - a deletion older than 7 days, with alerts rising by attempts;
  - GPS found in a photo at `complete`, without logging coordinates;
  - reminder claims without a send (DD-5's revisit trigger).
- **The owner** of every alert is the developer, the only operator. Runbooks follow [ADR 0008](../adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md).
- **The morning target:** Neon wakes in a few hundred milliseconds; Lambda's cold start is measured. Both belong in the 3-second target's measurement.

**2026-12-09, from Judgments (resolved, ADRs [0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) and [0011](../adr/0011-judgments-measured-on-our-own-labelled-sets.md)):**
- **Token counts per Bedrock request:** input and output tokens from the response, the model, the reader version and the trigger (upload, backfill, measurement), with no Closet contents. Cost is worked out from a dated price table in configuration; the measurement run reports cost per photo, and each backfill wave what it spent against its budget.
- **New alerts:** a backfill wave that spent its budget and paused; a reading run that ended failed (already listed as failed Items).
- **Never logged:** the model's raw answer, and values it returned outside the lists (only their rate is counted).

**2026-12-09, from Data ownership, isolation and readiness for deletion (resolved, ADRs [0012](../adr/0012-accounts-kept-apart-by-row-level-security.md) and [0013](../adr/0013-data-kept-ready-for-deletion.md)):**
- **Logs carry no account id** and no Closet contents, and every log group keeps 14 days. Object keys start with the account id, so a log line must never print a key.
- **A new alert:** a deletion whose second pass of `forget` hasn't run 2 hours after its start (the fence is at least 1 hour).

**2026-12-10, from Platform and delivery (resolved, ADRs [0014](../adr/0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)–[0017](../adr/0017-app-delivered-through-eas-before-the-stores.md)):**
- **Alarms the release relies on:** CodeDeploy's bake in prod rolls back on alarms for 5xx answers, function errors and any DLQ message ([ADR 0015](../adr/0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md)). Their names and thresholds are decided here.
- **New alerts:**
  - a limit reached: API throttling, Bedrock's daily count, New Items per account per day, a Neon quota ([ADR 0014](../adr/0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md));
  - the budget emails at US$8 and US$12, and the stop firing;
  - Cost Anomaly Detection;
  - Neon's spending email at US$8;
  - GitHub Actions at 75% of its included usage;
  - a release stopped by `verify`;
  - an automatic rollback during the bake;
  - a failed TestFlight renewal.
- **Where alerts go:** budget alerts are email (up to 10 addresses and one SNS topic). Every alert's owner is the developer.
- **The monthly cost comparison** (Cost Explorer by account and service, Bedrock by its per-purpose profiles, Neon by project) is written in the worklog.
- **Each environment** is its own AWS account, so telemetry is per account. The management account runs nothing.

**2026-12-10, from The Suggestion engine (resolved, [ADR 0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) and [ADR 0008](../adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md) amended):**
- **The 3-second target** is measured from the app: from opening the day to its pictures shown, cold start, Neon, the network and the pictures included. The engine's own share is checked only by a benchmark in the pull-request checks, which proves there is no algorithmic blow-up, not the time on Lambda. Decide here how the target is measured and alerted, and whether the server's read time is recorded beside it.
- **Lists and Suggestions show a thumbnail** of about 512 px, made on the phone at upload, so the pictures fit the target on a phone network.
- **Counts the engine can give with no Closet contents:** the set number of a day (every new set, a Swap or an Occasion change), and whether the day is short. The Swaps before a Choice, for the "Help improve the app" figures, need their own count, because the set number also rises when the Occasion changes.

> **Now:** no Lambda, CodeDeploy, TestFlight or `staging` (ADRs 0019, 0020, DD-11). The alarms the release relies on are those of the deploy decided in step 2. The worker's health signal is in ADR 0020.

### Question: Consent and outside services

Which outside services receive what, and how does consent per purpose gate every flow of data out?

- **The list:** sign-in, cloud, object storage, push, email, Weather, and any AI service. For each: what it receives, its country, whether it holds per-account data, and how that data is deleted.
- **The consent module:**
  - the purposes;
  - the record (what was agreed, when, and the version and language of the wording);
  - checking consent before data leaves;
  - withdrawing consent.
- **On paper:** adding a purpose after sign-up (seam 8), and the conduct rule during the four weeks (§7).
- **Inputs** to the English privacy policy and terms.

A one-way door: gets an ADR.

**Comments carried from the design phase:**

**2026-12-07, from Getting the app onto phones without a store:** the Expo push service keeps, per device, the native token, an installation ID and the app and project IDs, but no account ID. No way to delete a token or retention period is documented. Sending through FCM and APNs directly is supported, but Firebase backups take up to 180 days to clear, longer than the 30 days in §7. Decide here how push meets "ready for deletion" (§11.2).

**2026-12-07, from Can an outside AI service keep nothing?:** if a hosted vision model is used, Amazon Bedrock with retention set to none is the only option an individual can switch on alone. Whether Claude Haiku called from Singapore is processed in other countries is unconfirmed.

**2026-12-07, from Warmth and the Weather:** the weather service and the city.
- **Open-Meteo:** the only service with seven days of hourly feels-like.
  - Its free API is for non-commercial use: no subscriptions or ads. Paid plans existed at $29 a month in 2023; the current price isn't published.
  - The 10,000 calls a day are counted per IP, so a shared backend shares one quota.
  - Its logs may keep coordinates for 90 days.
- **Alternatives:**
  - MET Norway allows commercial use but logs IP and coordinates, and goes 6-hourly after about 2.5 days.
  - OpenWeather allows commercial use and says it keeps no request parameters, but is hourly for only 48 h.
- **Feels-like differs between services** (HANDOFF §12 accepts this).
- **Position to city:** an offline lookup against GeoNames (CC BY 4.0) sends nothing off the phone. Apple deprecated `CLGeocoder` in iOS 26, and from Jan 2027 Google Play asks apps for coarse location when precise isn't needed.

**2026-12-08, from The macro shape (resolved):**
- **Item reading** is the one module that sends photos to an outside service (Bedrock, retention none), and it sends nothing that identifies the user. Its purpose, model and region go on the list here.
- **Consent** owns the consent records and the age check at sign-up, without keeping the birth date.
- **Messages** sends push to the phones (edited 2026-12-09: no longer web push).

**2026-12-09, the PWA dropped by the user ([ADR 0004](../adr/0004-native-expo-builds-android-first.md)):**
- **Push is native again:** FCM on Android and APNs on the iPhone, directly or through the Expo push service. The first comment's question is live: the Expo push service documents no way to delete a token, and Firebase backups take up to 180 days to clear.
- **Photo metadata:** since iOS 17 the user decides in the photo picker whether location goes with a photo. Metadata is still stripped on our side.

**2026-12-09, from Identity and accounts (resolved, [ADR 0005](../adr/0005-sign-in-with-better-auth-and-native-id-tokens.md)):**
- **No outside sign-in service:** Better Auth runs in our backend and Postgres. Google, and later Apple, act only as the identity provider.
- **The privacy baseline (DD-4, HANDOFF §7 and §11.2):**
  - Consent becomes the terms and privacy policy accepted once, which covers the Closet, plus a tap per optional purpose (Wear history, Help improve the app, later Should I Buy).
  - The four-week conduct rule is dropped. A new service, country or wording goes into the policy and is announced in the app.
  - Outside services may keep data on their published deletion schedule, so the Expo push service and FCM are no longer ruled out by it. The policy names each one with its schedule.
- **Sign-up:** Identity runs it. Consent records the acceptance and the 18+ statement (no birth date) and never sees `sub`.

**2026-12-09, from Backend building blocks (resolved, ADRs [0006](../adr/0006-postgres-on-neon-over-the-standard-protocol.md)–[0009](../adr/0009-module-data-access-drizzle-roles-and-migrations.md)):**
- **Neon is a new outside service.** Its terms now come from Databricks (MCSA and DPA: no sale or sharing; deletion within 30 days after termination on request). It holds every account's data except photos: emails, Details, Choices, consent records. Name it in the privacy policy (DD-4).
- **Its copies:** a restore window of up to 7 days on Launch, and a deleted project recoverable for 7 days. Both are within the 30 days of HANDOFF §11.2.

**2026-12-09, from Judgments (resolved, ADRs [0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) and [0011](../adr/0011-judgments-measured-on-our-own-labelled-sets.md)):**
- **The Bedrock route** is chosen by the Details yardstick and cost, not by geography: in-Region, cross-Region within a geography (APAC), or global. Retention `none` is set per Region and doesn't propagate, and the start-up check proves only the source Region's setting, so a cross-Region route is used only once AWS's documents confirm it keeps nothing. In Singapore, Haiku 5.5 is priced only on the global route; Nova Lite has in-Region pricing.
- **The countries Bedrock may process in** go into the privacy policy (DD-4).
- **What crosses:** the photo and the instructions with the value lists, nothing that identifies the user. The raw answer is neither kept nor logged.
- **The first user's photos join the measurement set only if they agree.** This is a purpose of its own.

**2026-12-09, from Data ownership, isolation and readiness for deletion (resolved, ADRs [0012](../adr/0012-accounts-kept-apart-by-row-level-security.md) and [0013](../adr/0013-data-kept-ready-for-deletion.md)):**
- **How long the consent record is kept after deletion:** decide it here. The tombstone is kept exactly as long, so the job runner's check never goes wrong.
- **Consent's `forget`** keeps the record and adds the date of deletion.
- **The measurement-set purpose:**
  - Withdrawing it, or deleting the account, removes the copied photos and their labels through the set's own `forget`.
  - The copies record which account they came from.
  - The wording should say the developer sees and labels these photos.
- **During a deletion,** the Operator's lookup by email may find two Accounts, the one being deleted and a fresh one, because the sign-in link is removed at the start.
- **Our own copies' clocks**, for the privacy policy:
  - Neon's history: 7 days;
  - old photo versions: 7 days;
  - logs: 14 days;
  - queues: 4 days, and DLQs 14, ids only.

**2026-12-10, from Platform and delivery (resolved, ADRs [0014](../adr/0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)–[0017](../adr/0017-app-delivered-through-eas-before-the-stores.md)):**
- **Where data lives:** everything we store is in ap-southeast-1 (Singapore): S3, Parameter Store, SQS, and both Neon projects. Bedrock follows ADR 0010's route rule; in Singapore, Claude Haiku 5.5 is reachable only through the Global profile.
- **Services to add to the list:**
  - Cloudflare: registrar and DNS only; the proxy is off, so no app traffic passes through it;
  - Amazon SES: the two emails, sent from our own domain;
  - GitHub: code and CI; no user data, and no photo of the measurement set in artifacts or logs;
  - Expo EAS: builds and updates of the app's code; what EAS Update learns from each phone that fetches an update is to be stated;
  - Apple TestFlight, from the iPhone step.
- **The first user as an App Store Connect user** (TestFlight internal testing) may see part of the app's App Store Connect pages.
- **The measurement set** sits in the `staging` account. Consented photos are copied in, and removed by the set's `forget`, through a narrow grant to prod's `jobs` role ([ADR 0016](../adr/0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)).

**2026-12-10, from The Suggestion engine (resolved, [ADR 0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) and [ADR 0008](../adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md) amended):**
- **The day's Occasion stays in Daily Outfits.** It filters Items, shows with the day and feeds the short-day note. It never goes to Messages, Should I Buy, Wear history or the figures, and it is removed with its day (DD-6).
- **The engine sends nothing outside:** it works on Item ids, Details and the feels-like range, inside the backend.

> **Now:** no Expo push, EAS or TestFlight (ADR 0019). Messages' channel to the phone is decided with Messages, after step 2. No `staging`, so the measurement set's account is decided again (DD-11).

### Question: Checking the shape against every intent and seam

Does every intent, seam and later boundary have its place, without forcing a change to any interface the slices prove (HANDOFF §11.5 point 4)?

- Walk HANDOFF §3–§9 and §11.6, mapping each item to a part.
- Walk the ten Should I Buy seams, and the before-a-second-user and launch seams (§11.8).
- Check the premise: is the whole built around the right kind of system for its workload, cost and way of running, with standard mechanisms rather than homemade ones? The user's own skills `arch_premise_audit` and `structural-antipatterns`, kept outside this repository, can serve as lenses.
- Anything that fails goes back to its ticket.

**2026-12-09, from Judgments (resolved, ADRs [0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) and [0011](../adr/0011-judgments-measured-on-our-own-labelled-sets.md)):** seams 1–5 and 10 on paper:
- **Seam 1 (several pieces):** Item reading answers "several pieces"; locating each piece later is behind the same interface.
- **Seam 2 (a worn photo or a screenshot):** Item reading takes the kind of photo; the first version accepts only the user's own photo of one Item.
- **Seam 3 (cutout off a person):** the cutout is its own interface, its adapter on the phone or inside Item reading; original and cutout are separate write-once photos.
- **Seam 4 (likeness):** its own stateless module over whole Items, up to three closest Items with the Details that differ.
- **Seam 5 (Should I Buy's Match):** Outfit rules' third question, with a Candidate locked.
- **Seam 9 (Bought), in passing:** Item reading's interface already takes the corrected Details as givens, so a Candidate's corrections can carry over to the new Item's reading.
- **Seam 10 (answering at once):** no judgment assumes it runs in the background.

**2026-12-10, from Platform and delivery (resolved, ADRs [0014](../adr/0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)–[0017](../adr/0017-app-delivered-through-eas-before-the-stores.md)):** points to check on paper.
- **Should I Buy's seams** need no new kind of infrastructure: Candidates' photos go in the same buckets, and their readings go through Item reading's limits.
- **Every boundary the proof path crosses on the real environment** has a test in the release:
  - the flow test on `staging`;
  - the deep check before traffic in prod;
  - the OIDC refusals;
  - `verify`'s checks.
- **The rollback rule in ADR 0017** (accepted 2026-12-10): the app uses a backend capability only one release after it went live. Check that the proof path's features can be split that way.

**2026-12-10, from The Suggestion engine (resolved, [ADR 0010](../adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) and [ADR 0008](../adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md) amended):**
- **Seam 5, to check on paper:** the Candidate is locked into its part. Its per-part count runs over the whole Closet, with Unavailable Items and Accessories included and Weather and Occasion ignored. "Three others" uses the same draw in Outfit rules, with the Outfits already shown held by the app for that check. No interface changes.
- **Seam 10:** every read works the set out while the user waits. Nothing is prepared ahead.

> **Now:** the boundaries step 2 crosses are those of ADR 0020 (no `staging` flow test, no `verify` job unless step 2 keeps one). ADR 0017's rollback rule no longer applies.

### Open when step 2 is planned again

- [ADR 0020](../adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md), "Open when step 2 is planned again": the instance size; how requests reach the instance, with TLS; how the two processes are run, deployed and rolled back (with its two points of 2026-12-15, restarting an unhealthy process and the API's health checks); the new spending stop.
- What step 2 covers is listed in [`PLAN.md`](../../PLAN.md), "Step 2: online".

#### What each runbook says (step 2)

- Recommended: written in the step that builds each operation.
- Left because nothing on the local slice runs on `staging` or `prod`.
- **2026-12-14:** there is no `staging` (DD-11). The runbooks for `prod` come when step 2 of `PLAN.md` is planned again.

#### The GPS end-to-end test's CI (step 2; the user asked to be reminded)

- Building the app in CI: Gradle with JDK 17 and SDK 37, or an EAS build.
- The Android emulator on a private repository's `ubuntu-latest` runner: 2 vCPU and 8 GB, with KVM enabled through a udev-rule step.
- Maestro: Apache-2.0, needs Java 17, supports API 37 since 2.11.0. Detox doesn't support Expo, and EAS Workflows' Maestro job isn't on the Free plan.
- GitHub Free's allowance of about 2,000 minutes a month, with no published run times: measure the first runs.
- **2026-12-14:** the GPS test is now a browser test with Playwright (ADR 0019), so the Android build, the emulator and Maestro no longer apply. Its CI minutes are still to be measured.
- When it runs: every app change, or only when the upload code or native code changes.
- The picker's `quality`.
- Left by the user's decision: photos first leave the developer's computer at the proof path.

> **Now:** of the list above, only the run times and GitHub's minutes, and when the test runs, still apply. The picker's `quality` was retired by ADR 0019.

## Any milestone

#### Product terms found during the build

- Recommended: the agent proposes each to the user, and `GLOSSARY.md` takes it through `domain-modeling`. Engineering terms go into `DESIGN.md`, not the glossary. An intent changes only through the user, recorded in HANDOFF's "Changed" list as in the design phase.
- Left because the local slice adds no intent.

