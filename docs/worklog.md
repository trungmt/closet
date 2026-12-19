# Worklog

One entry per ticket, written in the ticket's pull request as part of its definition of done ([`AGENTS.md`](../AGENTS.md)). The developer's focused hours per ticket are the data `PLAN.md`'s estimates are redone from, at each milestone's acceptance ([`PLAN.md`](../PLAN.md), "How the estimates work"). A time log per task is what calibrates later estimates (Watts Humphrey's Personal Software Process).

- **Focused hours** are time at the computer on the project, waiting on the agent included. Time away while the agent runs alone doesn't count ([`PLAN.md`](../PLAN.md)). The developer counts them with any timer, rounded to the quarter hour.
- **The hours stay local** (the user, 2026-12-17). The agent asks for them at the end of each ticket and writes them in `.local/hours.md` on the developer's computer, which git ignores: one line per ticket with its date, issue, milestone, the estimate made at the start and the actual hours, the review included. An entry here carries no hours. Each milestone's total goes into `PLAN.md` when it is accepted ([`platform.md`](design/platform.md)).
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
- **Learning note:** <link to docs/learning-notes/…>.
```

## Entries

## 2026-12-19 · #4 The phone's browser shows the backend's liveness reply

- **Pull request:** #<pr>. **Milestone:** 1.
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
- **Learning note:** [`2026-12-19-4-liveness-reply.md`](learning-notes/2026-12-19-4-liveness-reply.md).
