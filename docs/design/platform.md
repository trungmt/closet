# The platform: the backend, the repository and the local environment

The backend's shape, the repository it lives in, its data access, its API and the environment it runs in on the developer's computer. First built in milestone 1. The modules' own work is in their documents; this one holds what every module stands on.

## Responsibility

- **The backend:** one NestJS modular monolith, built once into one Docker image and run as two processes, `api` and `worker` ([ADR 0020](../adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md)).
- **`shared`:** what has no business rules.
- **The platform history:** the migrations every module stands on.
- **The repository:** the web app, the backend and the generated API client in one pnpm repository ([ADR 0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md), [ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md)).
- **The local environment:** Docker Compose, and the processes on the host ([ADR 0021](../adr/0021-local-environment-on-localstack.md)).

## Modules and boundaries

From [ADR 0009](../adr/0009-module-data-access-drizzle-roles-and-migrations.md):

- Each part of the macro shape is one NestJS module in its own folder, calling the others in process through their interfaces, with dependencies in one direction.
- Three layers keep the boundaries:
  1. an architecture test;
  2. dependency injection that exports only interfaces under tokens, with no global database client and no `forwardRef`;
  3. a Postgres role per module, proved by a "permission denied" test.
- **One composition root per process** (`api`, `worker`). Tests assemble the same root and change only its edges ([`testing.md`](testing.md), point 2).
- Sources: NestJS's docs on modules, custom providers and circular dependencies; Kamil Grzybek's *Modular Monolith with DDD*.

## `shared`

On the local slice: the account context and the one helper that sets it transaction-locally, errors, configuration from the environment, the clock, and the one logger under the logging rule in [`DESIGN.md`](../../DESIGN.md). Nothing with a business rule goes in it.

## What it owns: the platform history

The first migration history, before any module's:

- the schemas;
- the module roles, which own no table and have no `BYPASSRLS`;
- the migrator and `closet_sweep`;
- default privileges, with the init script that creates the roles in Postgres ([ADR 0012](../adr/0012-accounts-kept-apart-by-row-level-security.md), ADR 0021).

## Database and data access

- **Postgres on Neon's Launch plan** from step 2, through the pooled endpoint with the `pg` driver, small pools opened lazily per role, and retries for the wake-up ([ADR 0006](../adr/0006-postgres-on-neon-over-the-standard-protocol.md)).
- **Locally, Postgres in Docker** at the same major version (`postgres:18.7`), with the same driver and roles.
- **Drizzle,** with each module's tables in its own `pgSchema`. A migration history per module, the platform history first, and a migrator role (ADR 0009).
- **Migrations:** SQL reviewed in the pull request, forward-only, expand-then-contract.
- **Better Auth's tables in Identity's schema** are the local slice's first check, in milestone 2 (`identity.md`'s section of [`carried-over.md`](carried-over.md)).
- AWS's new-account credits pay small bills but drive no choice; the cap is reckoned at list price.

## The API

From [ADR 0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md), as amended by ADR 0019:

- REST, with OpenAPI generated from the code and committed, and a generated client.
- Problem Details for our endpoints, and Better Auth's contract for its sign-in routes.
- The API sits under `/api` on the web app's origin (ADR 0019).
- `X-App-Contract-Revision` comes from the running JavaScript bundle and is stored with its spec. oasdiff checks against every supported revision, and a field is removed only after the last revision using it leaves support.
- An "update required" gate, handled from the first build that leaves the developer's machine.
- A flow test per revision signs in through that bundle's Better Auth client with a test-key token, and opens the Closet, today's Suggestions and "update required". A real Google sign-in is tried when Better Auth is upgraded.
- Only a tab left open runs an older bundle, so how the per-revision checks run is reshaped when step 2 is planned again.

## The local environment

From ADRs 0019, 0020 and 0021:

- **Docker Compose** starts Postgres 18 and LocalStack for S3 and SQS. The LocalStack image is pinned to a dated release, never `latest`, and quits without `LOCALSTACK_AUTH_TOKEN`. Signature checks are on.
- **LocalStack's auth token** (the user, 2026-12-17):
  - On the developer's computer it lives in `~/.config/closet/localstack.env`, outside the repository and outside the shell's profile, so no other process inherits it. In CI it is the GitHub Actions secret `LOCALSTACK_AUTH_TOKEN` (the start-the-build runbook, step 3).
  - Only the LocalStack service receives it. The `api`, the `worker`, the web app, the package scripts and the other services never see it. Recommended: Compose's `env_file` on that one service, required, with CI writing the secret to a file only its job reads and pointing Compose at it.
  - A missing token stops `docker compose up` with a clear error before any service starts.
  - It is never printed or logged. Commands that print a container's environment, such as `docker compose config` and `docker inspect`, are kept out of scripts and CI.
  - Agents never open, print or edit the file.
  - **Proved locally and in CI at milestone 3's start,** where LocalStack first joins Compose, with ADR 0021's check of the pinned image: LocalStack reports its license activated, and S3 and SQS answer a basic round trip (an object written and read back, a message sent and received). Until then, a one-off run of the pinned image checks the personal token.
- **On the host:** the backend's `api` and `worker`, and the Vite dev server. Configuration comes from the environment. The backend listens on loopback; only the Vite dev server listens on the Wi-Fi network (#4).
- The S3 client uses `requestChecksumCalculation: "WHEN_REQUIRED"` everywhere.
- The worker reads LocalStack's SQS as it reads SQS in prod. There is no dev-only poller.
- Bedrock is called for real from the developer's computer, through SSO, in an AWS account whose retention is `none` (ADR 0021's entry 1, milestone 6).
- The phone's browser opens the Vite dev server over Wi-Fi. Google sign-in there needs an HTTPS origin (ADR 0019's entry 1, milestone 2).
- The setup before milestone 1 is the [start-the-build runbook](../runbooks/start-the-build.md). AWS waits until milestone 6, and no Android tools are needed.

## Choices

The agent's own, taken in #4 (`AGENTS.md`):

- **The spec and the client.** The backend's `openapi` script writes the spec from the built code, with the app assembled as `main.ts` assembles it but never listening; `main.ts`, the tests and the spec share one setup function, so all three see the same routes. The client is generated with openapi-typescript and called through openapi-fetch: the generated file holds only types, so a spec change shows as a small diff. Hey API and Orval also write TanStack Query hooks, but are at 0.x with breaking releases and have half its downloads or fewer (npm, 2026-12-19). `packages/api-client` reads the spec through a dev dependency on the backend, so a backend change marks the client and the web app as affected; read by a path, a changed spec would skip the client's checks.
- **TypeScript 6.0 and the client generator.** One TypeScript, 6.0, everywhere. TypeScript 7, the native compiler, has no JavaScript compiler API, which Nest's CLI and openapi-typescript use. An override accepts 6.0 in openapi-typescript's older peer range ([TD-1](../tech-debt.md)). Revisit when both support 7.
- **Lint and format: oxlint and Prettier,** as the NestJS starter and Vite's React template ship them. Warnings fail the lint. typescript-eslint, the alternative, supports TypeScript only below 6.1.
- **A dependency version must be three days old** to be installed (`minimumReleaseAge` in `pnpm-workspace.yaml`; a day in #4, three days since #5, with the user, 2026-12-26). Set explicitly, the wait is strict: a younger version fails the install, where pnpm's default adds it to an exclude list without a word. Every install, CI's frozen one included, checks the lockfile's entries against it.
  - **Why three days:** malicious releases are mostly caught and pulled within hours (chalk and debug, September 2025, lived about two hours), and three days also passes npm's 72-hour unpublish window. Dependabot's default cooldown has been three days since July 2026, and `.github/dependabot.yml` sets it explicitly; Dependabot takes pnpm's window as a floor. The window applies to every resolution, an agent's `pnpm add` mid-ticket included, which gets less scrutiny than a Dependabot pull request, so it is no shorter.
  - **A version needed sooner,** such as a security fix: add `name@version` to `minimumReleaseAgeExclude`, with a comment saying why. Dependabot resolves a security update with the window off, but CI's install still checks the lockfile, so its pull request may need that entry until the version is three days old.
  - **What it doesn't stop:** a backdoor left dormant, a maintainer's sabotage, a compromised build. The lockfile, review and the secret scan are the other layers.

Taken in #5, the agent's own unless marked:

- **CI's shape** (`.github/workflows/ci.yml`):
  - **It always starts,** with no `paths:` filter: a required check whose workflow never starts leaves the pull request waiting for good. A `scope` job decides which checks run, and a job it skips counts as passed.
  - **One required check, `CI gate`,** waits for every other job (`if: always()`), so adding or renaming a job never touches the ruleset.
  - **Triggers:** every pull request, whatever its base, and pushes to `main` only. Eight of eleven mature repositories read (pnpm, Vite, Next.js, React, Node.js, Svelte, the GitHub CLI, Astro) leave `pull_request` unfiltered, so a stacked pull request gets checked too; `push` is limited to `main` because a push to a pull request's branch already runs it once.
  - **A new push cancels the older run** of the same pull request. Runs on `main` are never cancelled: each commit keeps its own result, so the merge that broke it can be found.
  - **Least privilege:** `permissions: contents: read`, `persist-credentials: false`, no secrets, no `id-token`. Every action is pinned to a full commit SHA, which the repository also requires.
  - **Prettier's `format:check`** runs too: it is cheap, and a formatting slip never comes back as noise in a later diff.
- **Which checks run** (`.github/scripts/scope.sh`, with the user, 2026-12-25 and 2026-12-27). Documentation (markdown and `docs/`) runs only the secret scan; a file inside a workspace folder runs the affected workspaces' checks; anything else, and every push to `main`, runs every check. It is fail-safe: a path nobody listed runs more, never less. Each pattern carries the reason it holds, to be moved when that stops being true.
  - **A renamed file counts under both its paths** (`--no-renames`): with git's rename detection, a code file renamed to a note looked like documentation only.
  - **`apps/` and `packages/` hold only workspace folders:** a file directly in them stops the run until it moves (the user, 2026-12-27), and `pnpm affected` fails when it selects no workspace, so a run never passes having checked nothing.
  - It has no table test: three real runs proved docs-only, affected and every check, and the rule is five patterns long. Revisit when it grows, as n8n's tested classifier did; Prisma's near-identical bash one is untested.
- **`pnpm affected <script>`** wraps the filter, leaving out the root package. It has no `--if-present`: pnpm 12 already exempts `test`, and the flag would hide a mistyped script name.
- **Spec drift, in every run that isn't documentation only** (`pnpm check:spec`, with the user, 2026-12-26). It deletes the spec and the client, regenerates them, then fails on any change `git status --porcelain` shows for the two files, so a deleted or untracked file fails too, a generator that moved its output elsewhere included, where `git diff --exit-code` passes (as Kubernetes' `hack/lib/verify-generated.sh` checks). Both files are committed: the spec for review and the contract's history (ADR 0007), the client so a build needs no generation step; Kubernetes commits its spec and its generated clients too. Generating takes about 3 seconds in CI. Switch to running it only when pnpm's graph marks the client as affected when it takes more than about 30 seconds, or needs a service to generate; that adds a condition that could skip it silently.
- **The web app's build, in every run that isn't documentation only** (`pnpm build:web`, the Checks job's last step, with the user, 2026-12-27). `vite build` resolves imports and settings the typecheck never reads: an import of a missing file passed the typecheck and failed the build. Only the web app needs the step: the backend's `nest build` runs inside `check:spec`, and `api-client` has no build. It takes about 2 seconds, and every workspace change reaches the web app through its dependencies anyway.
- **The secret scan** (`pnpm check:secrets`, with the user, 2026-12-26):
  - gitleaks' official Docker image, pinned by tag and digest, run with `--network none` and the repository mounted read-only, over `git log` of the run's range: a pull request's commits since its base, or the commits a push to `main` added. Together the ranges cover the whole history, each commit scanned once, and a secret a later commit deleted is still found.
  - The script counts the range first: gitleaks reports "no leaks found", exit 0, when git can't read the range.
  - Over gitleaks-action, which defaults to an older gitleaks, checks no checksum, needs a license key for organizations and pull-request write access for its comments. Over a downloaded binary: the image needs no download, checksum and unpacking code, and runs the same command locally and in CI.
  - Dependabot can't update the image: its GitHub Actions parser skips `docker://` references, and the script isn't a workflow. The tag and digest are bumped by hand. Revisit in #6, where `compose.yaml` arrives and Dependabot's `docker-compose` ecosystem could carry it.
  - It is the only secret scanner once the repository is private: GitHub's secret scanning and push protection are free on public repositories only.
  - CI's job calls `scripts/check-secrets.sh` directly, not `pnpm check:secrets`: it installs no Node, since gitleaks runs in Docker, and installing it would add about 10 seconds to every run, docs-only ones included (with the user, 2026-12-27). Switch to `pnpm check:secrets` when the script gains logic in `package.json`.
  - A pre-commit hook running the same scan on the developer's computer: later (the user, 2026-12-26). It would stop a secret before the push, where CI finds it only after, when the secret must already be rotated.
- **Dependency updates** (`.github/dependabot.yml`): npm (through pnpm) and the GitHub Actions, weekly. Each ecosystem gets one pull request with its minor and patch updates, and one per major update, which may break and is reviewed alone. Security updates open at once and alone. Every version update waits three days (above).
- **No cache in CI** (with the user, 2026-12-26). The first runs took 29 to 40 seconds, the install 1 second; restoring a cache costs about as much, and a cache shared across branches is one more thing that can be poisoned. Switch to `actions/setup-node`'s `cache: pnpm` when the install takes more than about a minute or a run more than five.
- **The repository's settings,** set by the user by hand in the repository's Settings on 2026-12-26, and checked with `gh api` the same day (#11's body). This list is their one record. The [start-the-build runbook](../runbooks/start-the-build.md) covers only the setup before milestone 1, and a runbook comes with the operation that needs one, such as rebuilding the repository or turning it private (with the user, 2026-12-27).
  - a ruleset on `main`: changes only through a pull request, `CI gate` required, no force push and no deletion, no approval (a lone developer can't approve their own pull request), no bypass, and no rule that the branch be up to date (the run on `main` after the merge catches what that would);
  - secret scanning and push protection; Dependabot alerts, malware alerts and security updates, the last ungrouped;
  - only collaborators open pull requests, and a pull request from any outside contributor waits for approval before its workflows run: two layers, the second for when the first is loosened;
  - every action pinned to a full commit SHA;
  - the repository is public so the mentor can follow the build, and turns private when that ends (the user, 2026-12-25). No choice here rests on it being public. Turning private switches off secret scanning and push protection unless GitHub Secret Protection is paid for, which leaves gitleaks in CI the only secret scan, and CI's minutes start counting against the plan's ([`testing.md`](testing.md), CI's time and minutes).

## Tests

The platform's checks cross modules, so [`testing.md`](testing.md) holds them: typecheck and lint, the architecture test, spec drift, migrations from empty, the role test, the logging rule and the supply chain.

## ADRs

[0006](../adr/0006-postgres-on-neon-over-the-standard-protocol.md), [0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md), [0009](../adr/0009-module-data-access-drizzle-roles-and-migrations.md), [0012](../adr/0012-accounts-kept-apart-by-row-level-security.md), [0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md), [0020](../adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md), [0021](../adr/0021-local-environment-on-localstack.md).

## Open at implementation

### Node's version (milestone 1)

**Answered with the user, 2026-12-17:** Node 24, pinned to the same version on the host, in CI and in the Docker image.

- Node 26 entered Active LTS only on 28 October 2026, too new for the user's taste. Node 24 is in Maintenance LTS until 30 April 2028 (the Node.js release schedule, read 2026-12-17).
- The design phase's reason, Lambda's runtime, no longer holds (ADR 0020).
- Moving to a newer line is a one-line change. Revisit before Node 24's end of life.
- **Pinned in `.nvmrc`** (#4), read by nvm on the host, by `actions/setup-node`'s `node-version-file` in CI (#5), and by the Docker image as a build argument. pnpm is pinned by the root `package.json`'s `packageManager`, and another pnpm on the host switches to it.

### The repository's layout, and "affected workspaces" (milestone 1)

**Answered with the user, 2026-12-17:** pnpm workspaces, with no other build tool.

- Three workspaces: `apps/web` (the web app), `apps/backend` (NestJS: `api` and `worker` from one codebase and one image) and `packages/api-client` (the client generated from the OpenAPI spec, used by the web app and the flow test).
- CI runs the checks of affected workspaces only: `pnpm --filter "...[origin/main]"`, the workspaces changed since `main` and every workspace that depends on them.
- A change to a file outside every workspace that the build reads (the lockfile, the Compose file, CI's workflows, the root `package.json` and shared configuration) runs every check. Otherwise the filter would find nothing affected and skip them all.
- A pull request that changes only documentation (`*.md`, `docs/`) runs only the secret scan (the user, 2026-12-17, with CI's minutes in [`testing.md`](testing.md)).
- **Built in #5:** any file outside every workspace that isn't documentation runs every check, a wider rule than the list above, so no file the build reads can be missed. A file directly in `apps/` or `packages/` stops the run, since those folders hold only workspaces (the user, 2026-12-27; Choices, which checks run).
- Turborepo or Nx only if this falls short, for example when CI gets slow enough that cached task results would pay, with an ADR.

### The pull request template (milestone 1)

**Answered with the user, 2026-12-17:** no GitHub pull request template. A pull request's body follows the `pr` skill's template (Summary, Evidence, Merge Danger), as `AGENTS.md` already asks.

- The red runs' output goes in Evidence. The worklog entry is a file in the diff. The learning note stays on the developer's computer (the user, 2026-12-21).
- The definition of done stays a list in `AGENTS.md`, not a checklist in the body.
- The design phase recommended a template carrying the definition of done as a checklist. Two templates for one body would have competed with the skill's.
- **Answered with the user, 2026-12-14,** for the skill: `.agents/skills/learning-note/`, with a link at `.claude/skills/learning-note`. The labels are `reopen` and the setup's triage labels, made at the start of the build.

### How the developer times focused work (milestone 1)

**Answered with the user, 2026-12-17:** any timer, with hours rounded to the quarter.

- The hours stay on the developer's computer, in `.local/hours.md`, which git ignores: one line per ticket with its date, issue, milestone, the estimate made at the start and the actual hours at the end. The agent asks for them at the end of each ticket and writes the line.
- The ticket's entry in `docs/worklog.md` is pushed with its pull request, without the hours.
- **Risk:** the file has no backup. A lost disk loses the data the estimates are redone from. The developer backs it up as they choose.

### Who records the actual hours in `PLAN.md` (milestone 1 onward)

**Answered with the user, 2026-12-17:** the agent, when each milestone is accepted. It adds up the milestone's tickets in `.local/hours.md`, writes the total under "Actual" in `PLAN.md`, and redoes the remaining estimates. Only those totals are pushed, in the acceptance's pull request.

### Health checks (milestone 1, a reminder, not a question)

**Gone through with the user, 2026-12-17.** The user had asked on 2026-12-15 to be reminded when the build starts.

- **Milestone 1's reply from the backend is the API's liveness endpoint:** it answers HTTP and never touches Postgres, as ADR 0020's starting recommendation has it. Built in #4, and never cached. Until Postgres arrives (#6), only the code's shape keeps it away from the database.
- **The API's readiness** (the configuration loaded, one connection to Postgres made, checked only at start and during a deploy) is decided with ADR 0020's "Open when step 2 is planned again", entry 3.
- **The worker's health signal** is built in milestone 5 (ADR 0020, "Keeping the process alive"). Docker alone restarts a container that exited, not one marked unhealthy, so a worker that finds itself frozen must exit, or another tool must restart it.

### Schemas and roles for modules not built yet (milestone 2 on)

- Recommended: the platform history adds each one when its module arrives.
- Left because it is an additive migration either way.

### Seed data for development (milestone 4)

- Recommended: none at first. If repeated runs need a Closet, a script uploads sample photos through the real upload path.
- Left because it is dev tooling.

### How the hourly sweep is started locally (milestone 5)

Found on 2026-12-15. In AWS, EventBridge Scheduler queues the sweep every hour. Locally, LocalStack starts only S3 and SQS, and ADR 0021 removed the dev-only poller that fired the sweep on a configured interval. Nothing written down starts it now.

- Starting point: a configured interval in development, sending the sweep's message to LocalStack's queue so the worker takes it as in prod. Tests start the sweep directly.
- Left because it is development tooling; the sweep itself is fixed by ADRs 0008 and 0020.
