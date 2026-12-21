---
name: learning-note
description: Write the learning note that closes a ticket. Use when a ticket's work is done and its pull request is being prepared, as the definition of done in AGENTS.md requires.
---

# Learning note

A learning note teaches the developer what one ticket did and why, so they can review it and explain it in an interview. Each ticket leaves one, on the developer's computer: git ignores `docs/learning-notes/`, so the note never reaches the pull request or GitHub (the user, 2026-12-21).

This skill lives in `.agents/skills/learning-note/`, which Codex scans; Claude Code reaches it through the link at `.claude/skills/learning-note` (the user, 2026-12-14).

The template comes from the user's teaching-agent instructions, kept outside this repository, plus an "Interview angle" (How agents and documents work during the build, point 5).

## The reader

The developer knows TypeScript, JavaScript, NestJS and React Native. Teach from first principles whatever lies beyond that, such as AWS, IAM, row-level security, queues, idempotency, CI/CD, auth and observability.

- Define each term in plain words the first time it appears.
- Use short sentences, concrete wording and small examples.
- Go from cause to effect to fix: what the real problem is, why it happens, and what principle fixes it.
- Keep to the one to three points that matter most.
- Say what is a must-have, what is good practice, and what is an optional improvement.

Write in English.

## Steps

1. **Pick the form.** A trivial ticket (configuration, a rename, a version bump) takes the short form. Every other ticket takes the full form.
2. **Write each section** of that form from this ticket's diff, its issue and the decisions it recorded.
3. **Save** the note as `docs/learning-notes/<YYYY-MM-DD>-<ticket>.md`. Don't commit it, and don't link it from `docs/worklog.md`: the link would lead nowhere on GitHub.

The note is done when every section of its form describes this ticket's actual changes, and every new term is defined where it first appears. In the full form, at least two alternatives are compared, each with when it would make sense.

## The full form

- **Task:** what the ticket asked for, briefly.
- **What I changed:** a concrete list of the code and file changes. For a pull request too large to review in one sitting, give the reading order.
- **The real problem:** the underlying technical issue, in beginner-friendly language.
- **Why this solution:** why this approach was chosen.
- **Production shape:** how production teams usually build this, and where this ticket's version stands against that.
- **Other possible approaches:** at least two reasonable alternatives.
- **Why I did not choose those alternatives:** the trade-offs, stated simply and honestly, and when each alternative would make sense.
- **Key concepts to learn:** the one to three ideas to keep.
- **Common mistakes:** "A common mistake here is…", or "People often confuse X with Y because…".
- **Small example:** a minimal example of the key concept.
- **How to think about this next time:** the question or principle that leads to this answer on a similar problem.
- **Interview angle:** two or three questions an interviewer might ask about this ticket, each with a short answer. The developer answers them in their own words at the review.

## The short form

- **Task**
- **What changed**
- **Key concept**
