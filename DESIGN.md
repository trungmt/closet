# Design

The index of Closet's design: the deployables, the modules with what each is responsible for, and the rules every module keeps. Each line points to the ADR or document that holds the decision and its reasons. [`AGENTS.md`](AGENTS.md) says when to read what.

## The deployables

The macro shape was drawn in the design phase and changed on 2026-12-14 by ADRs 0019–0021 and design debt DD-11.

- **The web app:** one single-page app in React, TypeScript and Vite, laid out for a phone first and opened from a link in the phone's browser. It shares one origin with the API, which sits under `/api` ([ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md)).
- **The backend:** one NestJS modular monolith, built once into one Docker image. On one EC2 instance in Singapore the image runs as two processes: `api` serves requests, and `worker` reads the job queues ([ADR 0020](docs/adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md)).

Why this shape (from the design phase, kept after the mentor review on 2026-12-14):

- **A modular monolith, not a plain monolith** (one codebase and one shared set of tables, with no module boundaries).
  - For: when AI agents write the code, each module owning its data and reached only through its interface keeps a change inside one module. The boundaries are checked, by an architecture test, dependency-injection rules and a database role per module, so code written by agents can't quietly cross them. An agent working on one module reads only that module and the interfaces it calls. A module can be split out later, taking its schema and migration history with it.
  - Against: more structure up front (an interface between modules, a schema and a role per module), and no join or transaction across modules: data from another module comes through its interface.
- **NestJS, not Fastify or Express on their own.**
  - For: modules and dependency injection are built in, and a module exports only its interface, which the boundaries rely on. Guards, validation and OpenAPI generation come with the framework. The developer already builds with NestJS. It is built as a long-running server, which is how ADR 0020 runs it.
  - Against: decorators and the framework's conventions to follow.
- **SQL by default:** there is no clear reason for NoSQL, and SQL is easier to query and test. The data is relational (an Item belongs to an Account, an Outfit is made of Items), the queries are simple, and the schema is stable.

Around them:

- Postgres on Neon, over the standard driver ([ADR 0006](docs/adr/0006-postgres-on-neon-over-the-standard-protocol.md)).
- Photos in a private S3 bucket; SQS and EventBridge Scheduler for background work ([ADR 0008](docs/adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md), as amended by ADR 0020).
- Amazon Bedrock reads photos, with retention set to `none`. Match and Warmth are written rules. There is no Python worker ([ADR 0001](docs/adr/0001-hosted-model-and-rules-for-judgments.md), design debt DD-1).
- **Environments:** the developer's computer, with Postgres and LocalStack in Docker Compose ([ADR 0021](docs/adr/0021-local-environment-on-localstack.md)), and `prod`. There is no `staging` ([DD-11](docs/design-debt.md)). How `prod` is built, released and undone is decided when step 2 of [`PLAN.md`](PLAN.md) is planned again.

## The modules

Each module owns its data in its own schema and is reached only through its interface. "First built" names the milestone of `PLAN.md` that first builds it, or the block after step 2 that the design phase sketched.

| Module              | Responsible for                                                                                                                                                              | First built              | Decided in                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity            | Who is calling: Accounts, sign-in links (provider and `sub`, never the email), sessions. Revokes sign-in when the account is deleted.                                        | Milestone 2              | [ADR 0005](docs/adr/0005-sign-in-with-better-auth-and-native-id-tokens.md), DD-3                                                                                                |
| Consent             | Whether data may go out for a purpose: the consent records and the 18+ statement.                                                                                            | After step 2 (Sign-up and consent) | DD-4, DD-9                                                                                                                                                                      |
| Closet              | One account's Closet: Items, photos written once, Details with worked-out and corrected values kept apart, reading runs. The upload and the hourly sweep.                    | Milestone 3              | ADRs [0008](docs/adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md), [0010](docs/adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md), 0020 |
| Item reading        | Turns a photo into every Detail it shows, "several pieces", or a reason to turn it away, with the reader version. Keeps nothing, and sends nothing that identifies the user. | Milestone 6              | ADRs 0001, 0010, [0011](docs/adr/0011-judgments-measured-on-our-own-labelled-sets.md), 0020                                                                                     |
| Outfit rules        | Stateless. The good-enough Outfits as a set to count and draw from, whether one Outfit is still good enough, and what goes with a locked Item. Veto rules with no score.     | Milestone 7              | ADRs 0010, 0011                                                                                                                                                                 |
| Daily Outfits       | Suggestions for a day in view, kept with the revisions and rule versions they were judged with; Choice, Unavailable and Wear history.                                        | Milestone 8              | ADRs [0003](docs/adr/0003-check-revisions-on-read-not-events.md), 0010; DD-6, DD-8                                                                                              |
| Weather             | The warmest and coolest feels-like of a day, and a stale flag. Knows nothing finer than a city.                                                                              | After step 2 (Weather) | HANDOFF §4.1                                                                                                                                                                    |
| Messages            | The Morning reminder and the two emails.                                                                                                                                     | After step 2 (Messages) | ADR 0008, DD-5                                                                                                                                                                  |
| Account deletion    | Everything gone within 30 days: calls each module's `forget`, keeps tombstones.                                                                                              | After step 2 (Account deletion) | [ADR 0013](docs/adr/0013-data-kept-ready-for-deletion.md)                                                                                                                       |
| Improvement figures | Counts and times for the week-4 review, only with consent.                                                                                                                   | After step 2 (Ready for the first user) | HANDOFF §9                                                                                                                                                                      |

What each module must not know (the design phase's macro shape):

- **Identity:** anything in a Closet.
- **Consent:** Closet contents.
- **Closet:** Outfits, days, Suggestions, what is worn.
- **Item reading:** accounts, the rest of the Closet.
- **Outfit rules:** photos (it receives their ids and never reads them), accounts, days (the day's Occasion, the forecast, Unavailable).
- **Daily Outfits:** how the rules decide, how Details are worked out, where the location came from.
- **Weather:** the Closet, any position finer than a city.
- **Messages:** anything in a Closet (HANDOFF §4.5).
- **Account deletion:** how each module stores its data. It calls each module's `forget`.
- **Improvement figures:** which Items or Outfits.

Data whose shape the product fixes, like Details, lives with the Item. Data whose shape a model fixes would live with that judgment; none exists while the judgments keep nothing, and DD-1 keeps the rule for its return.

Not modules:

- **`shared`:** the account context and the one helper that sets it, errors, configuration from the environment, the clock, and the one logger ([`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) in the carried-over decisions).
- **Telemetry:** shared infrastructure, never holding Closet contents, decided at the design check ([The design check](docs/design/carried-over.md#the-design-check-between-milestones-9-and-10)).
- **Candidates:** Should I Buy's, on paper only (HANDOFF §11.8).

**Design documents.** Each module gets `docs/design/<module>.md` when it is first built, and the web app and the platform get `docs/design/app.md` and `docs/design/platform.md`. Each holds the module's responsibility, the data it owns, its interface promises and invariants, what it must not know, the two-way doors chosen with their reasons, its ADRs, its tests and its "Open at implementation" list, in about 150 lines or fewer. It is updated in the same pull request as any change to those.

Until a document is written, what it starts from is in [`docs/design/carried-over.md`](docs/design/carried-over.md): the design phase's decisions and open entries that no ADR holds, sorted by the document that takes them.

Each design document is written at the start of the milestone that first builds its part, before the tickets are cut, so its open entries are gone through with the user first. Milestone 1 writes `app.md`, `platform.md` and `testing.md`. Each document's hours are in that milestone's fixed hours in `PLAN.md` (the user, 2026-12-14).

## Rules every module keeps

- **One schema per module.** No module reads or writes another's tables. Each connects as its own Postgres role with its own migration history, and an architecture test enforces the boundary ([ADR 0009](docs/adr/0009-module-data-access-drizzle-roles-and-migrations.md)).
- **Interfaces only.** Questions and commands go through a module's interface. Dependencies between modules go one way.
- **Postgres across modules:** no foreign key, join, view or transaction crosses a schema, and an account is a plain id in each module. Idempotency comes from unique constraints. Nothing runs on a timer inside Postgres (no `pg_cron`, no `LISTEN`/`NOTIFY`, no queue), and there is no cache server and no extension ([ADR 0009](docs/adr/0009-module-data-access-drizzle-roles-and-migrations.md)).
- **Revisions checked on read.** A module that keeps a result built from another's data records the revisions it used, and checks them on read. There are no domain events and no outbox. No decision rests on a result older than its source data ([ADR 0003](docs/adr/0003-check-revisions-on-read-not-events.md)).
- **Accounts kept apart twice:** by filtering in the application, and by Postgres row-level security under a transaction-local account context that fails closed ([ADR 0012](docs/adr/0012-accounts-kept-apart-by-row-level-security.md)).
  - Only the API guard and the job runner, after checking for a tombstone, create the account context. It never comes from a request's body or URL.
  - Item reading and Outfit rules take no account.
- **Ready for deletion:** every row and storage key carries its account, deletes are real, and our own copies expire on fixed clocks. Every module that keeps data has `forget(account)`, which deletion runs twice around a fence of at least an hour, and a test fails when a module that keeps data lacks one. Background work never writes for a deleted account ([ADR 0013](docs/adr/0013-data-kept-ready-for-deletion.md), HANDOFF §11.2).
- **Background work:** a job's state lives in the row that owns it, and handlers are idempotent. The worker deletes a message only after its job commits. Nothing polls Postgres, and an hourly sweep sends again what was left behind ([ADR 0008](docs/adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md), [ADR 0020](docs/adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md)).
- **Photos go from the browser straight to S3,** through presigned links, in three idempotent steps: the slot, the upload, `complete`. Closet refuses a photo that carries GPS (ADRs 0008, 0019 and 0020).
- **The logging rule:** every log line goes through the one logger, and holds only ids, counts, durations and error kinds. No request or response body, Detail, photo key or link, token or cookie appears in a log (the local slice's logging rule; ADR 0020). Telemetry never holds Closet contents (HANDOFF §11.2).
- **AWS credentials** come from SSO on the developer's computer and from the instance profile in prod, never from the image, a file or the environment ([ADR 0016](docs/adr/0016-environment-built-from-terraform-and-rebuilt-from-nothing.md), ADR 0020). Other configuration and secrets come from the environment, never from the code (HANDOFF §10).
- **REST and OpenAPI:** the spec is generated from the code and committed, with a generated client ([ADR 0007](docs/adr/0007-rest-and-openapi-checked-against-every-supported-app.md), as amended by ADR 0019).
- **Every text is translatable,** and formats come from the phone (HANDOFF §11.2).
- **Testing:** real modules, with fakes only at the edge where our code calls out. Each check names the mechanism whose absence turns it red.

  `docs/design/testing.md` is written at milestone 1's start (the user, 2026-12-14). Until then the source is [`testing.md`](docs/design/carried-over.md#testingmd-what-the-tests-prove-and-where-they-run) in the carried-over decisions.

## Open at implementation, by milestone

The agent goes through these with the user at the start of the milestone named, before cutting its tickets ([`AGENTS.md`](AGENTS.md)). Each source holds the question, the recommendation to start from, and why it was left. The milestones were tagged from `PLAN.md` on 2026-12-14. Entries from the design phase's tickets are written out in full in [`docs/design/carried-over.md`](docs/design/carried-over.md), under the document that takes them; the Source column names that document.

This index stays until every part has its design document. At the start of the milestone that first builds a part, that part's entries move into its document and leave this table (the user, 2026-12-14).

| When | Entry | Source |
|---|---|---|
| Before 1 | Where the setup writes its `## Agent skills` block (the runbook follows the recommendation) | [the start-the-build runbook](docs/runbooks/start-the-build.md), step 5 |
| Milestone 1 | The pull request template that carries the definition of done (the skill's place is answered) | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 1 | How the developer times focused work | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 1 | Who records the actual hours in `PLAN.md` | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 1 | Node's version (its reason, Lambda's runtime, no longer holds) | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 1 | The repository's layout, and "affected workspaces" | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 1 | The web app's libraries for routing and server state (the recommendation predates ADR 0019; the queue's store is IndexedDB) | [`app.md`](docs/design/carried-over.md#appmd-the-web-app) |
| Milestone 1 | Keeping tests apart in the database | [`testing.md`](docs/design/carried-over.md#testingmd-what-the-tests-prove-and-where-they-run) |
| Milestone 1 | CI's time and GitHub Actions minutes | [`testing.md`](docs/design/carried-over.md#testingmd-what-the-tests-prove-and-where-they-run) |
| Milestone 1 | Time in tests | [`testing.md`](docs/design/carried-over.md#testingmd-what-the-tests-prove-and-where-they-run) |
| Milestone 1 | A reminder, not a question: go through health checks with the user (the worker's liveness is built in milestone 5; the API's liveness and readiness are decided with step 2's entry 3). The user asked on 2026-12-15 to be reminded when the build starts [ADR 0020](docs/adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md), Open when step 2 is planned again, entry 3; [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 2 | An HTTPS origin for the phone | [ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md), entry 1 |
| Milestone 2 | Google's button or Better Auth's redirect flow | ADR 0019, entry 2 |
| Milestone 2 on | Schemas and roles for modules not built yet | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 3 | The storage host the phone sees (ADR 0019's single origin settles the backend's address) | [`closet.md`](docs/design/carried-over.md#closetmd) |
| Milestone 3 | An integrity checksum on presigned PUTs | [`closet.md`](docs/design/carried-over.md#closetmd) |
| Milestone 3 | How the isolation suite lists every endpoint | [`testing.md`](docs/design/carried-over.md#testingmd-what-the-tests-prove-and-where-they-run) |
| Milestone 3 | The photos tests use | [`testing.md`](docs/design/carried-over.md#testingmd-what-the-tests-prove-and-where-they-run) |
| Milestone 3 | A check, not a question: the pinned LocalStack image passes the upload's checks before the upload is built on it; with it, locally and in CI, the auth token's license activation and a basic S3 and SQS round trip | [ADR 0021](docs/adr/0021-local-environment-on-localstack.md), Consequences; [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 3 | How the 10 MB limit is enforced: the slot carries each file's size, and `Content-Length` is signed | [ADR 0020](docs/adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md), Open at implementation, entry 1 |
| Milestone 3 | CORS on the photo bucket for the browser's PUT | ADR 0020, Open at implementation, entry 5 |
| Milestone 3 | What happens when `complete` refuses a photo for GPS: the page's message, and the Item removed at once | ADR 0020, Open at implementation, entry 6 |
| Milestone 4 | What the browser hands over for an iPhone photo, HEIC or JPEG | ADR 0019, entry 3 |
| Milestone 4 | Signing out with uploads pending (ADR 0019 settles keeping the screen awake), and tying each queue entry to its account | [`app.md`](docs/design/carried-over.md#appmd-the-web-app) |
| Milestone 4 | Caching on the phone | [`app.md`](docs/design/carried-over.md#appmd-the-web-app) |
| Milestone 4 | Seed data for development | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 5 | When the sweep removes an Item that never got its photo: 24 hours from its last link | ADR 0020, Open at implementation, entry 2 |
| Milestone 5 | Only one of the two files arrives | ADR 0020, Open at implementation, entry 3 |
| Milestone 5 | How the hourly sweep is started locally, now that ADR 0021 removed the dev-only poller (found on 2026-12-15) | [`platform.md`](docs/design/carried-over.md#platformmd-the-backend-the-repository-and-the-local-environment) |
| Milestone 6 | The starting Bedrock model and route (ADR 0020's targets assume Claude Haiku 5.5 through the Global profile) | [`item-reading.md`](docs/design/carried-over.md#item-readingmd) |
| Milestone 6 | The Length values beyond Knee | [`item-reading.md`](docs/design/carried-over.md#item-readingmd); [Item Details](docs/reference/item-details.md) |
| Milestone 6 | A turn-away or "several pieces" verdict | [`item-reading.md`](docs/design/carried-over.md#item-readingmd) |
| Milestone 6 | The reopen command | [`closet.md`](docs/design/carried-over.md#closetmd) |
| Milestone 6 | How faithful the fake Bedrock is | [`testing.md`](docs/design/carried-over.md#testingmd-what-the-tests-prove-and-where-they-run) |
| Milestone 6 | Which AWS account Bedrock is called in from the developer's computer | ADR 0021, entry 1 |
| Milestone 7 | The engine's budget | [`outfit-rules.md`](docs/design/carried-over.md#outfit-rulesmd) |
| Milestone 8 | Several requests on one day: the lock and the race tests | [`daily-outfits.md`](docs/design/carried-over.md#daily-outfitsmd) |
| Milestone 8 | The starting rule and the short part | [`daily-outfits.md`](docs/design/carried-over.md#daily-outfitsmd) |
| Milestone 8 | Today's date | [`daily-outfits.md`](docs/design/carried-over.md#daily-outfitsmd) |
| Between 9 and 10 | Instance size; requests and TLS; running, deploying and rolling back the two processes; the new spending stop | ADR 0020, "Open when step 2 is planned again" |
| Between 9 and 10 | What each runbook says, including starting the reopen command in `prod` | [The design check](docs/design/carried-over.md#the-design-check-between-milestones-9-and-10) |
| Step 2 | The GPS end-to-end test's CI, which the user asked to be reminded of. It is now a browser test with Playwright (ADR 0019), so its native-build parts no longer apply. | [The design check](docs/design/carried-over.md#the-design-check-between-milestones-9-and-10) |
| After step 2 (Building the Closet) | Deleting one Item while its PUT link is still live | ADR 0020, Open at implementation, entry 4 |
| Any milestone | A product term found during the build | [Any milestone](docs/design/carried-over.md#any-milestone) |

ADR 0019 retired two of the design phase's entries: the Expo SDK and the picker's `quality`.

Two more entries belong to Building the Closet, after step 2: whether a camera screen is needed once the setup target is timed, and the cutout's first adapter. They stay with the design phase's history, outside this repository, and come back when that block is planned.

Answered with the user on 2026-12-14 (Documents and agent workflow, entries 1 and 4):
- the `learning-note` skill lives in `.agents/skills/learning-note/`, with a link at `.claude/skills/learning-note`;
- the worklog gets one section per ticket, appended at the bottom;
- learning notes are named `docs/learning-notes/YYYY-MM-DD-<ticket>.md`, in English, and linked from the worklog.
