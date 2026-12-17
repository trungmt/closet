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

None yet.
