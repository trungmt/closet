# Testing: what the tests prove, and where they run

The rules every check keeps, the seams `tdd` works at, and the checks that cross modules. Each module's own checks are in its design document. Written at milestone 1's start from the design phase's testing strategy, as changed by ADRs 0019, 0020 and 0021.

## The rules for every check

- **Each check names the mechanism whose absence turns it red** (the "Red without" column). `test-proof-debt-audit` uses that column at the slice's acceptance.
- No AWS credentials.
- No network beyond the Compose services. Google and Bedrock are faked.
- No automatic retry of a failed test. A flaky test is a bug: it is fixed, or quarantined under the patch rule with a tech-debt entry.
- No coverage gate. A percentage rewards tests that run code without asserting anything, and the "Red without" column takes its place.
- Only affected workspaces run their typecheck, lint and tests (`platform.md`'s open entry on the repository's layout). Prettier, spec drift and the web app's build run in every run that isn't documentation only, and the secret scan in every run: each takes seconds, and a rule for skipping one could let through what it checks (`platform.md`, Choices).

## 1. Each module's test surface

The seams Matt Pocock's `tdd` asks to agree before writing tests, agreed once for the slice:

- **Identity:** through its interface and the HTTP guard, with real sessions from `testUtils` and ID tokens signed by a test key.
- **Closet:** through its interface and the upload endpoints, with LocalStack's S3.
- **Item reading:** through the worker's job handler, called with the message as the worker receives it. The worker's own tests (ADR 0020's "Tests that must exist") and the flow test go through LocalStack's SQS.
- **Outfit rules:** in process, with no database.
- **Daily Outfits:** through its interface.
- **The web app:** its logic in Node, with the upload queue's store injected ([`app.md`](app.md)).
- **Across modules:** the isolation suite and the flow test, through HTTP.
- **Below an interface:** unit tests only where logic is dense, at the agent's choice. One that repeats a test at the interface is deleted ("replace, don't layer", `codebase-design`).
- **Why:** the promises that matter most (isolation, roles, claims) live in the database, where a mocked repository can't see them. Unit, integration and end-to-end tests all stay, weighted toward integration through module interfaces, as in Kent C. Dodds' testing trophy and Spotify's testing honeycomb.

## 2. Real modules, fakes only at the edge

- In a module's tests, every other module we write is the real one. Only outside services are faked: Bedrock, Google, and later Open-Meteo inside Weather. A fake sits where our code calls out, never between two of our modules (`tdd`'s `mocking.md`: "Don't mock your own classes/modules").
- **Fixtures:** each module offers, through its own contract, fixtures that put its data in a state, such as Closet making Items with given Details. They run under the owner's role, so no module writes another's tables (ADR 0009). They load only in tests, and a test fails if any other configuration loads them.
- **One composition root per process** (`api`, `worker`). Tests assemble the same root and change only its edges: configuration (Bedrock's endpoint, storage and the queue), and providers (the clock, the random source and the test-key verifier). Each module still builds its own outside client (ADR 0009).
- **Why:** a fake of our own module is a copy from memory. When the module changes, the copy doesn't, and the tests stay green over a real bug.
- **The exception:** one of our modules that is itself slow, not because it calls out. Faking it then needs a second suite run against both. None exists on the slice.

## 3. The fake Bedrock is an HTTP server

- Item reading's real client points at it through configuration: the real SDK, `maxAttempts: 1` and the real timeout.
- It counts the requests it receives. Each test scripts it: an answer, malformed text, throttling, a 5xx, or a delay past the timeout.
- Its errors must be ones the SDK would retry. This is shown once with `maxAttempts: 3` giving three requests.
- Its answers are recorded from real Bedrock, called from the developer's computer (ADR 0021), by a script, and recorded again when the model or the prompt changes. A recording keeps the text output, the model id and the date, never a photo.
- **Why:** "at most 5 Bedrock requests per reading run" and "the SDK's retries off" are promises about requests reaching Bedrock. A fake above the SDK can't see the SDK's retries: if `maxAttempts` went back to its default of 3, such a test would stay green while Bedrock received up to 15 requests.
- **On the slice,** the recording script and the manual journey with real Bedrock prove the fake still matches. A scheduled contract test is left for the design check.
- **Cost (assumed):** 3–6 focused hours in all, about 2–4 more than a fake at our own port.

## 4. The flow test covers the whole journey

It runs in Node with the app's own API client ([ADR 0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md), amended):

1. sign in with the test key;
2. add about 10 photos through the app's upload queue, interrupted once and resumed from its store;
3. reading through LocalStack's SQS, the worker and the fake Bedrock;
4. the Closet;
5. Today's three Suggestions;
6. "update required".

It checks that every photo arrives exactly once. The upload queue's logic imports no browser API, so the test runs it with a store in Node. It leaves to the manual journey what only the phone's browser does: the picker, re-encoding through the canvas, the screen locked. HANDOFF §11.5 point 2 asks for an automated test on every boundary the journey crosses, and the upload and the reading are the riskiest (idempotency, DD-10). **Cost (assumed):** 4–8 focused hours.

## 5. CI starts the same Docker Compose file

CI runs `docker compose up --wait` on the file the developer uses, not service containers declared again in the workflow ([ADR 0021](../adr/0021-local-environment-on-localstack.md)). The environment is described in one place (HANDOFF §10), and every pull request re-proves that a fresh clone, with no volumes, comes up.

## The checks that cross modules

The local slice's pull-request checks that belong to no one module. The rest are in each module's document: `app.md` (the app), and, until their documents are written, `identity.md`, `closet.md`, `outfit-rules.md` and `daily-outfits.md` in [`carried-over.md`](carried-over.md) (`forget`, Identity, the upload, jobs, Outfit rules, Daily Outfits).

| Check | What it proves | Red without | What it doesn't prove | From |
| --- | --- | --- | --- | --- |
| Typecheck, lint and build, backend and app | the code builds: the backend with `nest build` (inside spec drift), the web app with Vite | the web app's build step: an import only Vite resolves passes the typecheck | behaviour | — |
| Architecture test | no import into another module's internals, no cycle; Better Auth only in Identity and the app's sign-in module; the Bedrock client only in Item reading; no module reads another's configuration keys; only the helper sets `app.account_id`; only the sweep uses `closet_sweep`; no `console`, and no logger but the one | each rule | SQL across schemas (the role test); deliberate misuse inside one process | ADRs 0005, 0009, 0012 |
| Spec drift | the committed OpenAPI spec matches the code, and the app's generated client matches the spec; a hand-edited or deleted generated file fails too, and so does one the generator no longer writes | the generation step | compatibility with older bundles: oasdiff starts with the first `app-rev` tag, in step 2 | ADR 0007 |
| Migrations from empty, with the init script | the one migrate command builds every schema; module roles own no table and have no `BYPASSRLS` | the init script's grants | Neon's own roles (step 2) | ADRs 0009, 0012, 0021 |
| Role test | each module role gets `permission denied` on every other schema | per-schema grants | misuse inside one process | ADR 0009 |
| RLS catalog test and per-role RLS tests | every per-account table has RLS enabled and forced, with its policy; A's context can't read or write B's rows; with no context nothing is visible | the policy, `FORCE` | a context set deliberately from the request (the architecture test and review) | ADR 0012 |
| The isolation suite, through every endpoint | HANDOFF §11.5's cases of A against B; the listing test fails when an endpoint has no case | the account filter and RLS | the job handlers (RLS and the jobs check cover them) | HANDOFF §11.5, ADR 0012 |
| The flow test | the whole journey, across every boundary it crosses; every photo arrives exactly once after the queue is interrupted | the wiring between modules, the queue's idempotency | the phone itself (the manual journey) | ADR 0007, amended |
| The logging rule | the one logger accepts only ids, counts, durations and error kinds; nothing else logs (the architecture test) | the logger's closed set of fields | what a developer puts into an id field (review) | the local slice |
| The supply chain | gitleaks finds no secret in any commit the run brings, one a later commit deleted included; every install checks the lockfile against the three-day release age; Dependabot opens grouped weekly updates | the scan; `minimumReleaseAge` | a secret in a format no rule knows; that a pushed secret is safe: the scan reports it after the push, so it is rotated (push protection stops the formats GitHub knows before); a malicious version older than the window | ADR 0005 |

## Proving the proofs

A check that keeps a promise is shown red with its mechanism missing in the pull request that adds it. This is `tdd`'s red step, and the output goes in the pull request's body.

- The promise-keeping checks are isolation, RLS, roles, the architecture rules, `forget`, the claim and the 5-request limit, the upload's idempotency and the GPS check.
- The red run happens on the agent's machine and is never pushed, so it costs no CI minutes and leaves no red commit. It takes about 10–20 minutes per check.

## Where checks run on the slice

- **The pull-request checks,** in CI, on every pull request.
- **The red runs,** on the agent's machine, above.
- **The manual journey,** on the developer's phone, with real Google and real Bedrock (`PLAN.md`, the local slice's acceptance).

The stages after the slice, the scheduled contract tests against Bedrock and the weather service, and whether a flow test on `prod` calls real Bedrock are left for the design check (`carried-over.md`).

## Not on the slice

- **Screen tests:** the slice's six screens mostly show data and call logic tested elsewhere, and their visual design isn't set. They come when a screen gets logic of its own (Swap, Choice, correcting a Detail), preferably by moving that logic out of the screen and testing it in Node.
- **The GPS end-to-end test:** a browser test with Playwright, in step 2 (ADR 0019).
- **Mutation testing,** with Stryker, a later extension. It would start with Outfit rules, which is pure and fast, and run by hand or weekly, never in the pull-request checks. A surviving mutant shows code that could break with no test noticing, such as `attemptCount < 5` changed to `<= 5`. Held back because each mutant reruns the tests, and mutants that change no behaviour must be sorted out by hand. Revisit when `test-proof-debt-audit` finds proof debt.

## The agent's own choices

No question needed: Jest or Vitest, the layout of test files, and the Node store behind the upload queue in tests.

- **Vitest runs the tests of every workspace that has tests** (#4, corrected in #5). The backend has used it since #4, as the NestJS 12 starter ships it, with no SWC plugin: Nest's injection by type needs decorator metadata, which Vite's transform emits. A throwaway test showed it on 2026-12-19, and the first provider injected into a tested module proves it for good. The web app adds Vitest with its first logic test, run in Node, by milestone 4's upload queue at the latest. The API client has none: it is generated, and the spec-drift check guards it. Playwright joins in step 2, for the GPS test only.
- **A workspace without a `test` script passes silently.** pnpm skips it in `pnpm test` and `pnpm affected test`, so the test step proves that the tests that exist pass, not that each workspace has tests. Review, and the slice's `test-proof-debt-audit`, check that a workspace with tests declares the script.

## Open at implementation

### Keeping tests apart in the database (milestone 1)

**Answered with the user, 2026-12-17:** one database per test worker, cloned from a template migrated once, all in the one Postgres container of the Compose file. Neon is never used by tests.

- Each test makes its own accounts, so tests in one worker don't meet either, and nothing is cleaned between tests.
- Tests are not wrapped in a transaction that rolls back: that would hide the transaction-local account context (ADR 0012) and break the race tests, which need two real connections at once. Truncating tables between tests was turned down as slow and serial.
- Roles belong to the whole Postgres cluster, so the init script makes them once. Grants and default privileges belong to each database, so the clones copy them from the template.
- `CREATE DATABASE … TEMPLATE` needs no other connection to the template, so the migrator disconnects before the clones are made.

### CI's time and GitHub Actions minutes (milestone 1)

**Answered with the user, 2026-12-17:** aim for pull-request checks under 10 minutes, and measure the first runs against the assumptions below. Three rules keep the minutes down:

- A new push to a pull request cancels the run still going for its older commit (`concurrency` with `cancel-in-progress`).
- A pull request that changes only documentation runs only the secret scan. A change to a file outside every workspace that the build reads runs every check (`platform.md`, the repository's layout).
- If the minutes run short, cache the pnpm store and the Docker images before paying. LocalStack's image, from milestone 3, is large.

The design phase's recommendation and its assumptions:

- Recommended: aim for pull-request checks under 10 minutes, and measure the first runs.
- Assumptions behind the estimate: about 8 minutes a run and 5 runs a ticket, so about 40 minutes a ticket; 20–40 tickets a month, so 800–1,600 minutes. GitHub Free includes US$12 of compute a month for private repositories, about 2,000 minutes on the Linux 2-core runner at US$0.006 a minute. With no payment method, workflows are blocked once it is used up, not billed ([GitHub's billing docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). Dependabot's own jobs are free, but the checks on its pull requests count. If the minutes run short, cache the pnpm store and the Docker images before paying.
- Left because it is measured, not decided.

**Measured in #5,** the first five runs of its pull request: 29 to 40 seconds each, against the 10-minute aim. The install took 1 second, so nothing is cached (the user, 2026-12-26; `platform.md`, Choices).

- **Billed minutes, not run time.** GitHub bills each job's minutes rounded up to a whole minute. A run of four jobs (`Scope`, `Checks`, `Secret scan`, `CI gate`) bills 4 minutes, however short; a documentation-only run, where `Checks` is skipped, bills 3.
- **Against the estimate:** about 4 billed minutes a run and 5 runs a ticket make about 20 a ticket, so 400–800 a month at 20–40 tickets, within the 2,000 minutes a private repository gets. The estimate assumed 8 minutes a run.
- **Revisit** when milestone 3 brings Compose and LocalStack into the checks: the image pull and `docker compose up --wait` will dominate the run.

### Time in tests (milestone 1)

**Answered with the user, 2026-12-17:**

- **`shared`'s clock is injected.** Our code asks the clock, never `new Date()`, and tests move a fake clock forward.
- **Timeouts come from configuration,** so tests run with short ones (60 seconds for a job in prod, a fraction of a second in tests).
- **No `sleep` in tests.** A test waits for a condition, with a deadline, or moves the fake clock.
- **Our SQL never calls `now()`** or `CURRENT_TIMESTAMP`, in queries or column defaults. The time is passed in from the clock (`WHERE last_link_at < $1`), or the sweep's 24 hours could not be tested with the fake clock.
- **What lives outside the Node process can't be moved:** a presigned link's expiry on LocalStack, SQS's visibility timeout. Those tests use short durations from configuration, and wait a little for real.
- **Libraries that read the time themselves,** such as Better Auth's session expiry, are outside the injected clock. How their time is tested is settled in milestone 2, with `identity.md`.

### How the isolation suite lists every endpoint (milestone 3)

- Recommended: read the operations from the committed spec, table-driven, so each case is a request actually run, not a name. Better Auth's routes, outside the spec, are listed from its router.
- Left because HANDOFF §11.5 fixes the requirement; this is the mechanism inside the suite.

### The photos tests use (milestone 3)

- Recommended: small generated JPEGs, one carrying GPS in its EXIF, committed to the repository. Never a real person's photo (ADR 0013: CI keeps no copy of a user's photo).
- Left because it is a fixture detail.

### How faithful the fake Bedrock is (milestone 6)

- Recommended: it copies the request checks real Bedrock applies to the calls Item reading makes (the model id, the image's size and format), and a recording keeps no image and no request body.
- Left because it sits inside the test kit; point 3 fixes where the fake sits.

The race tests are an entry under `daily-outfits.md` in [`carried-over.md`](carried-over.md).
