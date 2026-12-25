---
name: ticket-walkthrough
description: Walk the developer through a ticket as it is built, so they learn it layer by layer. Use at a ticket's start, before any code (the briefing, the estimate, the knowledge check, the questions, the map), and each time a layer of the map is built (its round).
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

Familiar words feel understood until someone has to explain them, so a level comes from an answer, never from the developer's own rating. "I don't know" is an answer too: level 0.

## At the ticket's start

Two messages, each answered once. The briefing comes first because an estimate or a decision made before the developer sees the ticket's shape is a guess (the user, 2026-12-25, at #5's start).

**The first message:**

1. **The briefing**, on one screen, in plain words: what the ticket changes for whoever uses the system, the intent it serves, its steps in build order (they become the map's parts), and what it leaves to other tickets. It says what each step does and leaves why each mechanism works to the rounds, so the knowledge check still measures the developer.
2. **The estimate.** Ask for their estimate in hours, made after reading the briefing. When they answer, write the ticket's line in `.local/hours.md`, with the actual hours left empty.
3. **The knowledge check.** List the concepts and tools the ticket brings in, from its issue, the design documents it names and the libraries it will add. Drop those in `.local/known.md`. For each one left, ask one question they answer in one sentence: why it exists, or when not to use it.

**The second message:**

1. **The levels:** each concept's level from its answer, with a word on what the answer missed.
2. **The ticket's questions:** each "Open at implementation" entry it covers, each other decision that is the developer's (a repository setting, a trade-off the documents leave open), and the test seams to confirm (`tdd`). Give each its context as a rule: the default, the condition that moves off it, and what each costs, in a small table. Name the concepts it rests on.
   - Resting on level 2 concepts only: answered now.
   - Resting on a level 0 or 1 concept: it waits for the round that teaches that concept. The layer is built on the agent's recommendation, and changed if the developer decides otherwise. When changing it afterwards would be costly, teach the concept at that layer's start and take the decision before building it.
   - "Not enough to decide yet" is an answer too: the question waits the same way.
3. **The map**, on one screen:
   - **Run time:** the request's path through the parts.
   - **Build time:** generated files and contracts, when the ticket has any.
   - **The parts:** one line each, with the round that will cover it. Mark the parts that carry a level 0 or 1 concept, and the questions waiting for that round.
4. **The agent's own choices**, under the map: one line each, with its reason. The developer may challenge any of them.

```text
Run time:    phone ──Wi-Fi──▶ Vite :5173 ──/api──▶ backend 127.0.0.1:3000 ──▶ {"status":"ok"}
Build time:  controller ──generate──▶ openapi.json ──generate──▶ api-client ──import──▶ web
The parts:   root (pnpm, Node)     [round: Workspace]
             apps/backend          [round: Backend]  ← liveness vs readiness: level 1
             packages/api-client   [round: Contract]
             apps/web              [round: Web]      ← one origin, CORS: level 1
```

The start is done when the line is in `.local/hours.md`, every concept has a level, every question is answered or waits for a named round, and the developer has approved the map. Code starts after that. The map later becomes the pull request's Summary and the learning note's Skeleton map.

## A round, after each layer

Build the ticket one part of the map at a time. When a part is built and its tests pass:

1. **Name the files:** the three or four to read carefully, those to skim, and the generated ones to skip.
2. **Explain each careful file** in a few lines: what it does, and why it is built this way.
3. **Show what can be shown:** a test run red with its mechanism missing, a contract broken on purpose, the page on the phone. Revert the demo afterwards.
4. **Ask two questions** the developer answers in their own words, aimed at the part's level 0 and 1 concepts.
5. **Point out the gaps** in their answers: what is missing or imprecise, and why it matters.
6. **Take the decisions that waited for this round,** now that its concept is taught. Change the layer if the developer decides otherwise.

A round is done when the developer has answered both questions, heard the gaps, and taken the decisions that waited for it. Record each concept they explained at level 2, here or in the interview angle, in `.local/known.md`. The gaps feed the learning note's Common mistakes.

A question beyond the ticket gets a two- or three-line answer in chat, and goes in the learning note's Further reading.
