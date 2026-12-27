# Agents

Closet is a web app that suggests what to wear using only the clothes a person already owns. Its first user is a member of the developer's family. The developer builds it with AI agents writing most of the code, to learn backend and cloud practice they can explain in an interview ([HANDOFF](HANDOFF.md) §1).

This file is the one source of instructions for every agent. Claude Code reads it through `CLAUDE.md`; Codex reads it directly.

## Read first

1. This file.
2. [`DESIGN.md`](DESIGN.md), before any ticket: the parts, the rules every part keeps, and each module's design document.
3. The module design documents in `docs/design/` that the ticket names, and the ADRs they link. Only those.

When documents disagree, the higher one wins:

1. [`HANDOFF.md`](HANDOFF.md): the intents.
2. The ADRs in [`docs/adr/`](docs/adr/). A superseded ADR is history: follow the one that supersedes it.
3. `DESIGN.md` and the module design documents.
4. [`PLAN.md`](PLAN.md): the roadmap.

The code is the truth of what is built. The design phase's history (its tickets and research) stays outside this repository; the documents here hold everything steps 1 and 2 need. [`docs/design/carried-over.md`](docs/design/carried-over.md) holds the decisions and open entries that no ADR holds, until each design document takes its part. [`docs/reference/`](docs/reference/) holds the reference lists and the user's draft rules.

**Documents:**

- Design documents don't copy the code: no schemas or endpoint lists, which the code and the OpenAPI spec hold. They point to them.
- A module's design document lives as long as the module. An answered entry is replaced in place (date, "with the user"), or by a link to a new ADR when the answer is a one-way door.
- A module's own `AGENTS.md`, with a `CLAUDE.md` importing it, is created only once the module's folder exists, and only for rules no automated check can enforce. It holds those rules and one line pointing to the module's design document, and this file points to it, because Codex's discovery stops at the working directory.

Product terms mean exactly what [`GLOSSARY.md`](GLOSSARY.md) says, and engineering terms what HANDOFF §10 says. Repository documents, and everything posted on GitHub (pull requests, reviews, comments, issues), are in English. Talk with the user in Vietnamese, keeping glossary terms in English.

## What you decide, ask, or reopen

From the design phase's rules for the local slice, and HANDOFF §11.3–§11.4.

- **Fixed:** the ADRs, the module table and the rules in `DESIGN.md`, and each milestone's scope and acceptance in `PLAN.md`.
- **Yours:** schemas, DTOs, endpoints, libraries no ADR chose, the layout of code and tests, and internal seams. Record a significant choice as an ADR and the rest in the module's design document.
- **Ask the user first:** every "Open at implementation" entry, before building the part it covers. Its answer replaces the entry (with the date and "with the user"), or becomes an ADR when it is a one-way door.
- **Changing a decision:** a new ADR supersedes the old one. ADRs aren't amended in place during the build.
- **Shortcuts** (a fake, a workaround, an adapter or a compatibility layer) follow the patch rule: compare one openly with the long-lived route, and record its bounded constraint and removal condition in [`docs/tech-debt.md`](docs/tech-debt.md). A fake waits only on something outside the code. The first tier of decisions (HANDOFF §11.2) takes no shortcut. A bridge, compatibility or transition layer never exists only to keep an intermediate step running.
- **Reopen** the design instead of patching around it, when a premise is wrong (foundation, lifecycle, API, ownership), or when what you built shows a better design:
  1. Open a GitHub issue labelled `reopen`, holding what you question, the evidence (links to code, tests or measurements), the proposal with its gain and its cost, and what it would change (ADRs, design documents, `PLAN.md`).
  2. Tell the user. Build nothing, other tickets included, until they have checked it, unless they allow it.
  3. Accepted: a new ADR supersedes the old one, or the documents change, linked from the issue. Rejected: the reason goes on the issue, which is closed. Raise it again only with new evidence.

  The bar is evidence and a concrete proposal. A style preference, a choice already yours, or a decision already argued with no new evidence doesn't meet it.

## Milestones and tickets

The work runs on Matt Pocock's skills over GitHub Issues.

**At a milestone's start,** before any ticket:

1. Gather every "Open at implementation" entry tagged with the milestone, in `DESIGN.md`'s index, in the design documents and in `docs/design/carried-over.md`, and every runbook its section in `PLAN.md` must deliver.
2. Write the design document of each module the milestone first builds, as `DESIGN.md` describes. Milestone 1 writes `app.md`, `platform.md` and `testing.md`. Take the document's section of `docs/design/carried-over.md` into it and delete that section, and move the module's entries out of `DESIGN.md`'s index into the document, in the same pull request. Its hours are in the milestone's fixed hours (the user, 2026-12-14).
3. Go through the entries with the user, one at a time, and record each answer.
4. Open a parent issue that links the milestone's section of `PLAN.md`.
5. Run `/to-tickets`: the tickets become its sub-issues, with native blocking edges. The developer approves the list. Steps 1 and 2 skip `/to-spec`, because their contracts are in the design documents. `implement-spec` isn't used: one integration branch with one large pull request works against reviewing and learning ticket by ticket.

**A ticket** is a tracer bullet: one narrow but complete behaviour through every layer, verifiable on its own, sized to one context window, with no bridge. It states the behaviour, the acceptance criteria, the modules it touches and what blocks it, and leaves the solution, files and code to whoever builds it. A ticket that lays a mechanism blocks every feature that needs it.

**Each ticket:**

1. Before any code, the `ticket-walkthrough` skill's start: the briefing, the developer's estimate, the knowledge check, the ticket's questions, and the map, which the developer approves.
2. `/implement #n` on a short-lived branch, with `tdd` at the seams agreed in [`docs/design/testing.md`](docs/design/testing.md), one layer of the map at a time, each layer ending on its walkthrough round, and `code-review` at the end, on the pushed branch's pull request, open as a draft. Its two reviewers post their findings there themselves, as GitHub reviews with comments on the lines; the agent that built the ticket gives them the evidence it has checked, then relays the reviews' links. On each thread it fixes, it replies, saying it made the fix and the reply on the developer's behalf, and resolves the thread (the user, 2026-12-26 and 2026-12-27).
3. The definition of done, below.
4. A pull request that closes the issue, its body written with the `pr` skill. Push the branch and open it without asking (the user, 2026-12-23).
5. The developer's review: they read the learning note, then the diff, and answer the note's interview questions in their own words. Point out the gaps in their answers. They approve.
6. The developer merges.

- **One at a time:** the local slice runs one ticket at a time, and one tool owns a ticket from start to end. Any other session working meanwhile uses its own `git worktree`, so the ticket's branch stays checked out.
- **Peer review:** a ticket touching sign-in, isolation, deletion or the upload also goes to the other tool (Claude Code or Codex), with the ticket and the diff and no checklist.
- **A pull request too large** to review in one sitting splits along a seam where both halves stand alone. Otherwise its learning note gives a reading order.
- **Reconcile** after every 3–4 merged tickets: propose reordering, merging, closing, splitting or adding tickets. The developer approves, and the worklog records it.
- **At a slice's acceptance:** its acceptance list in `PLAN.md`, plus `test-proof-debt-audit` (in `.agents/skills/`) over the slice's tests.

## Definition of done

All of it in the ticket's pull request:

- The checks are green.
- Each check that keeps a promise (isolation, RLS, roles, the architecture rules, `forget`, the claim and the 5-request limit, the upload's idempotency, the GPS check) was run red on your machine with its mechanism missing, and that output is in the pull request's body.
- Every decision taken is recorded: in the module's design document, an ADR, the tech-debt log, or an answered "Open at implementation" entry.
- An entry in [`docs/worklog.md`](docs/worklog.md). The developer's estimate goes in `.local/hours.md` at the ticket's start, and their focused hours at its end. The file stays on their computer (`docs/worklog.md` says how).
- A learning note, written with the `learning-note` skill, in `.agents/skills/learning-note/` and linked from `.claude/skills/` (the user, 2026-12-14). It stays on the developer's computer: git ignores `docs/learning-notes/`, so the note is neither in the pull request nor on GitHub (the user, 2026-12-21).
- The developer's approval.

Chat stays concise: the note does the teaching. When the developer asks a question, answer it directly, then say why, then give a small example.

## Commands

Commands live in the README and in the `package.json` scripts. Run them from there, so they stay in one place.

## Agent skills

### Issue tracker

Issues and tickets live in this repository's GitHub Issues, used through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
