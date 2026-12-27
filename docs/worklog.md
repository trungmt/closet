# Worklog

One entry per ticket, written in the ticket's pull request as part of its definition of done ([`AGENTS.md`](../AGENTS.md)). The developer's focused hours per ticket are the data `PLAN.md`'s estimates are redone from, at each milestone's acceptance ([`PLAN.md`](../PLAN.md), "How the estimates work"). A time log per task is what calibrates later estimates (Watts Humphrey's Personal Software Process).

- **Focused hours** are time at the computer on the project, waiting on the agent included. Time away while the agent runs alone doesn't count ([`PLAN.md`](../PLAN.md)). The developer counts them with any timer, rounded to the quarter hour.
- **The hours stay local** (the user, 2026-12-17). They go in `.local/hours.md` on the developer's computer, which git ignores, one line per ticket. At the ticket's start the agent writes its date, issue, milestone and the developer's estimate; at its end, the actual hours, the review included (the user, 2026-12-23). An entry here carries no hours. Each milestone's total goes into `PLAN.md` when it is accepted ([`platform.md`](design/platform.md)).
- **Reconciling** the ticket list after every 3–4 merged tickets gets its own entry: what was reordered, merged, closed, split or added, and the developer's approval.
- **Later entries** record each drill's time, and the monthly cost against the estimate in force ([ADR 0014](adr/0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)).

The entry's fields come from How agents and documents work during the build, point 4.

Entries are appended at the bottom, one section per ticket (the user, 2026-12-14).

## The shape of an entry

```markdown
## <YYYY-MM-DD> · <#issue> <ticket title>

- **Pull request:** <#pr>. **Milestone:** <n>.
- **Decisions:** each decision taken, and where it was recorded (design document, ADR, tech-debt log).
- **Open entries answered:** each "Open at implementation" entry answered, or none.
- **Reopens raised:** a link to each `reopen` issue, or none.
- **Surprises:** risks that hit, or none.
```

## Entries

## 2026-12-19 · #4 The phone's browser shows the backend's liveness reply

- **Pull request:** #8. **Milestone:** 1.
- **Decisions:**
  - Node pinned in `.nvmrc`, pnpm in `packageManager` ([`platform.md`](design/platform.md), Node's version).
  - The client generated with openapi-typescript and called through openapi-fetch, reading the spec through a dev dependency on the backend; one TypeScript, 6.0; oxlint and Prettier; a strict one-day wait before a new dependency version is installed ([`platform.md`](design/platform.md), Choices).
  - openapi-typescript's peer range widened to TypeScript 6.0 ([TD-1](tech-debt.md)).
  - Vitest in every workspace ([`testing.md`](design/testing.md), the agent's own choices).
  - The liveness page shows only the request and the reply; the translation library comes with milestone 2's sign-in ([`app.md`](design/app.md), the user, 2026-12-19).
- **Open entries answered:** none; milestone 1's were answered at its start. One question was asked during the ticket, the page's text, recorded above.
- **Reopens raised:** none.
- **Surprises:**
  - pnpm 12's default one-day wait isn't strict: it quietly excluded a version released hours earlier, which the review caught. Setting the wait explicitly made it strict.
  - The toolchain had moved past the design phase: NestJS 12, Vite 8, React Router 8, pnpm 12. TypeScript 7 can't be used yet. Both official starters now ship oxlint.
  - The backend's `PORT` and `HOST` keep their defaults in `main.ts` until `shared`'s configuration arrives.

## 2026-12-26 · #5 Every pull request runs the checks in CI

- **Pull request:** #11. **Milestone:** 1.
- **Decisions:**
  - CI's shape: always started, a `scope` job, one required check `CI gate`, every pull request and pushes to `main`, older pull-request runs cancelled, least privilege, `format:check` ([`platform.md`](design/platform.md), Choices).
  - Which checks run: a fail-safe rule with a reason per pattern and no table test; `pnpm affected` without `--if-present` (`platform.md`, Choices, with the user, 2026-12-25).
  - Spec drift in every run that isn't documentation only, both generated files committed, checked with `git status --porcelain`; it moves behind pnpm's graph past about 30 seconds (`platform.md`, Choices, with the user).
  - The secret scan: gitleaks' Docker image pinned by digest, over each commit of the run's range, the range counted first; bumped by hand until Dependabot can read it (`platform.md`, Choices, with the user).
  - Dependabot weekly, minor and patch grouped, majors and security updates alone, a three-day cooldown; pnpm's release age raised from one day to three ([`platform.md`](design/platform.md), Choices, with the user, 2026-12-26).
  - No cache in CI (`platform.md`, Choices; [`testing.md`](design/testing.md), CI's time and minutes, with the user, 2026-12-26).
  - The repository's settings and ruleset, set by the user by hand and recorded with their reasons only in `platform.md` (Choices), with what changes when the repository, public for the mentorship, turns private. The start-the-build runbook stays the setup before milestone 1 (with the user, 2026-12-27).
  - Which workspaces have tests, and what the test step proves, corrected (`testing.md`, the agent's own choices).
  - From the code review on #11, three ways a run passed without checking, closed: a renamed file counts under both its paths; `apps/` and `packages/` hold only workspace folders, a file directly in them stops the run, and `pnpm affected` fails when it selects nothing; CI builds the web app (`platform.md`, Choices; `testing.md`, the rules and the checks; with the user, 2026-12-27).
  - From the same review: spec drift deletes the generated files before regenerating them, so a generator that writes elsewhere fails; CI's secret-scan job calls its script directly, with no Node; the workflow's pnpm prefix named `PNPM_PREFIX` (`platform.md`, Choices, with the user, 2026-12-27).
  - A pre-commit hook for the secret scan: later (`platform.md`, Choices, with the user, 2026-12-26).
  - The code review's two reviewers post their findings on the pull request themselves, and everything on GitHub is in English ([`AGENTS.md`](../AGENTS.md), with the user, 2026-12-26).
- **Open entries answered:** none; milestone 1's were answered at its start. The first runs were measured against the answered entry on CI's time (`testing.md`).
- **Reopens raised:** none.
- **Surprises:**
  - gitleaks reports "no leaks found", exit 0, when git can't read the range it was given; the script counts the range first.
  - `git diff --exit-code` passes when a generated file is deleted; `git status --porcelain` catches it.
  - Dependabot skips `docker://` images, so the gitleaks image can't be updated by it yet.
  - Every pnpm install, CI's frozen one included, re-checks the lockfile against the release age, so a security fix younger than three days needs an exclude entry.
  - Dependabot's default cooldown became three days in July 2026, and it reads pnpm's `minimumReleaseAge` as a floor.
  - `testing.md` had claimed Vitest in every workspace; only the backend has tests yet.
  - `git diff --name-only` detects renames by default and lists only the new path, so a code file renamed to a note looked like documentation only.
  - A pnpm filter that selects no workspace exits 0 unless given `--fail-if-no-match`.
  - The typecheck passes an import only Vite resolves; only the build catches it.
  - A generator that writes its file elsewhere leaves the committed one untouched, and a drift check that only compares the committed file with itself passes.
- **After the merge (2026-12-27):** Dependabot read both ecosystems with no error. npm opened one `minor-and-patch` pull request with 10 updates (#14), and one pull request per major update (#15, #16). The actions were already at their latest versions, so none opened for them. #15, TypeScript 7, is red in CI: the Nest CLI needs TypeScript 6's compiler API.
