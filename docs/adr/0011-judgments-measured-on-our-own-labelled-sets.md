---
status: accepted
date: 2026-12-09
---

# Judgments are measured on our own labelled sets in every release, not on Polyvore

> **Amended on 2026-12-14 by design debt DD-11:** there is no `staging` for now, so the measurement can't run in `deploy-staging`. Where it runs, and where the set's bucket lives, are decided when the Measurement block is planned. The yardsticks and sets below stand.

Details and Match are measured in every release on two fixed sets that the project labels itself:
- photos of real Items, with every Detail labelled;
- Outfits drawn at random from that Closet, each labelled wearable or clashing.

Warmth is checked by reference cases taken from the standard tables. A release is blocked only when it changes a judgment's version and does worse than the live version by more than the noise. This replaces HANDOFF §9's Match yardstick, which was AUC on Polyvore Outfits on par with published results (about 0.84 to 0.90). Decided in the design map's Judgments ticket (the user, 2026-12-09).

## Why

- **AUC can't measure veto rules.** Rules answer yes or no, so they give only one cut-off point, and AUC needs a score.
- **Polyvore measures Polyvore's taste.** HANDOFF §3.3 rules out only clashes that sources broadly agree on, so lenient rules would score poorly by design.
- **Polyvore's access and terms are uncertain.** Access is gated, and its terms contradict each other (Pretrained models).
- **Outfits from the real Closet measure what the app promises.** They are lenient Outfits made of everyday clothes.
- **No absolute floor blocks a release.** HANDOFF §9 makes a missed yardstick the next piece of work, not a failed MVP, and §11.5 measures even while the first numbers are low. What a release must not do is make a judgment worse.

## Considered options

- **Keep Polyvore AUC as the main yardstick.** It doesn't fit rules, and it rewards the wrong taste.
- **Keep Polyvore as a second yardstick for the rules.** Same problem. It stays useful only for checking a learned challenger's weights during DD-1's trial.
- **The first user labels the Outfits.** That would measure one person's taste, which §3.3 rules out. The developer labels against a written standard instead.
- **A labelled set for Warmth.** People can't label "comfortable from X to Y °C" reliably, so reference cases from the standard tables are used instead.

## Consequences

- **Details:**
  - At least 8 in 10 Items need no correction of Category or Color (HANDOFF §9), measured on 40–60 labelled photos.
  - Also reported:
    - the accuracy of each other Detail, with Occasions reported separately and Daily's recall named;
    - repeatability, at least 95% of Details identical across two runs (without Occasion if needed);
    - the rate of values outside the lists;
    - the cost per photo, from real token counts;
    - a batch of 10 worked out within about a minute.
  - The first model is the cheapest on an allowed route that meets 8 in 10 and 95%.
- **Match:**
  - Outfits are drawn at random under the part rules (§3.2).
  - The developer labels them against a written standard: "most stylists would call it a clash", not "I wouldn't wear it".
  - The scored part holds at least 60 clashing Outfits, which means 200–300 labelled in all.
  - At least 95% of wearable Outfits pass; this is the floor.
  - The share of clashing Outfits turned down is reported, and the first version's number is the baseline.
  - The overall pass rate is reported, because it drives how often days come up short.
- **Warmth:** about 20 reference cases from the standard tables run as tests in every release, and the weekly conversation records complaints about the weather.
- **Every release** runs both sets and keeps the numbers with the release.
  - Details runs even when no judgment's version changes, to catch a provider changing its model without notice.
  - A backfill wave for a new reader starts only after its release passes ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)).
- **Each set is split** into a tuning part and a scored part, about 1/3 and 2/3.
  - Thresholds, prompts and rule tables are chosen on the tuning part.
  - Agents see errors item by item only on the tuning part; the scored part reports totals.
- **The photo set lives in a private bucket,** not in git, because the repository may be shown in interviews. The first user's photos join it only if they agree.
- **CI calls Bedrock** for every release, so it needs credentials and a retry for an outage. The cost is about US$0.04 per run.
- **DD-1's "How a challenger wins"** uses the same sets. A challenger must beat the live version by 10 points on Details (beyond the gap between the live version's two runs), or by 10 points of clashing Outfits turned down on Match.
- **HANDOFF §9 is amended,** and listed under "Changed during the design phase". The earlier wording is kept here: "measured in every release on a fixed set of Outfits with known answers, using the field's test of telling Outfits people made from random ones. The aim is to be on par with published results (AUC about 0.84 to 0.90). The exact number is set in the design phase."

**2026-12-10, amended by Platform and delivery (ADRs [0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md) and [0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)):**
- **The measurement runs in the `deploy-staging` job,** with the staging account's role, before the release can reach prod.
- **The set's bucket lives in the `staging` account.**
