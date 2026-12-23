---
name: ticket-walkthrough
description: Walk the developer through a ticket as it is built, so they learn it layer by layer. Use at a ticket's start, before any code (the estimate, the knowledge check, the map), and each time a layer of the map is built (its round).
---

# Ticket walkthrough

The developer builds Closet to learn backend and cloud practice they can explain in an interview. A ticket that lands forty files at once teaches nothing: the walkthrough shows the whole picture first, then one layer at a time, each checked in the developer's own words (the user, 2026-12-23, after rehearsing #4).

This skill lives in `.agents/skills/ticket-walkthrough/`, which Codex scans; Claude Code reaches it through the link at `.claude/skills/ticket-walkthrough`. The developer is the reader that the `learning-note` skill describes, under The reader; explain choices the way it says there. Talk with them in Vietnamese, keeping glossary terms in English.

## Two local files

Both stay on the developer's computer, where git ignores `.local/`. Create a file the first time it is needed.

- **`.local/hours.md`:** one line per ticket ([`docs/worklog.md`](../../../docs/worklog.md) says how).
- **`.local/known.md`:** the concepts the developer has explained at level 2, one line each: the concept, the date, the ticket, and where they showed it (a round, the interview angle). The knowledge check skips these.

## The levels

| Level | The developer… | Treat it as |
|---|---|---|
| 0 | has never heard of it | new: a round covers it |
| 1 | has used it, but can't say why it exists | new: a round covers it |
| 2 | says why it exists, and when not to use it | known: goes in `.local/known.md` |

Familiar words feel understood until someone has to explain them, so a level comes from an answer, never from the developer's own rating.

## At the ticket's start

One message, which the developer answers once:

1. **The estimate.** Ask for their estimate in hours, and write the ticket's line in `.local/hours.md`, with the actual hours left empty.
2. **The knowledge check.** List the concepts and tools the ticket brings in, from its issue, the design documents it names and the libraries it will add. Drop those in `.local/known.md`. For each one left, ask one question they answer in one sentence: why it exists, or when not to use it.
3. **The ticket's questions:** each "Open at implementation" entry it covers, and the test seams to confirm (`tdd`).

Then give each concept its level from the answer, with a word on what the answer missed.

Then the **map**, on one screen:

- **Run time:** the request's path through the parts.
- **Build time:** generated files and contracts, when the ticket has any.
- **The parts:** one line each, with the round that will cover it. Mark the parts that carry a level 0 or 1 concept.

```text
Run time:    phone ──Wi-Fi──▶ Vite :5173 ──/api──▶ backend 127.0.0.1:3000 ──▶ {"status":"ok"}
Build time:  controller ──generate──▶ openapi.json ──generate──▶ api-client ──import──▶ web
The parts:   root (pnpm, Node)     [round: Workspace]
             apps/backend          [round: Backend]  ← liveness vs readiness: level 1
             packages/api-client   [round: Contract]
             apps/web              [round: Web]      ← one origin, CORS: level 1
```

The start is done when the line is in `.local/hours.md`, every concept has a level, and the developer has approved the map. Code starts after that. The map later becomes the pull request's Summary and the learning note's Skeleton map.

## A round, after each layer

Build the ticket one part of the map at a time. When a part is built and its tests pass:

1. **Name the files:** the three or four to read carefully, those to skim, and the generated ones to skip.
2. **Explain each careful file** in a few lines: what it does, and why it is built this way.
3. **Show what can be shown:** a test run red with its mechanism missing, a contract broken on purpose, the page on the phone. Revert the demo afterwards.
4. **Ask two questions** the developer answers in their own words, aimed at the part's level 0 and 1 concepts.
5. **Point out the gaps** in their answers: what is missing or imprecise, and why it matters.

A round is done when the developer has answered both questions and heard the gaps. Record each concept they explained at level 2, here or in the interview angle, in `.local/known.md`. The gaps feed the learning note's Common mistakes.

A question beyond the ticket gets a two- or three-line answer in chat, and goes in the learning note's Further reading.
