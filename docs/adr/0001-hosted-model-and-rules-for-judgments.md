---
status: accepted (design debt DD-1)
date: 2026-12-08
---

# A hosted vision model and written rules for the judgments, not self-hosted learned models

Details are worked out by a hosted vision-language model on Amazon Bedrock, with data retention set to none. Match and Warmth are written rules over an Item's Details. The candidate plan in `AI/fashionclip-and-type-aware-model.md` (kept with the design phase's history, outside this repository), FashionCLIP for Details and a learned compatibility model for Match in a Python worker, is not built.

This is deliberately the easier option, not the best one in principle. The learned route had no evidence of beating rules or a hosted model. It served none of the learning outcomes in [HANDOFF](../../HANDOFF.md) §9, and it was the largest single cost in the build. It is recorded as design debt DD-1 in [`docs/design-debt.md`](../design-debt.md), together with the original direction and the triggers for revisiting it.

The simple MVP is built and finished on this choice first. Later, at a time not yet set, the learned route is tried against it on the MVP's own labelled sets: FashionCLIP against the hosted model for Details, and OutfitTransformer against the rules for Match. A challenger that wins under DD-1's rule gets a new ADR that supersedes this one for its judgment.

## Considered options

- **Self-hosted learned models (the original plan):** FashionCLIP zero-shot for Details, and OutfitTransformer on frozen FashionCLIP for Match, served by a stateless Python worker. Not chosen for now, because:
  - the Type-Aware checkpoint is gone;
  - the community OutfitTransformer weights are unverified and carry no licence;
  - FashionCLIP's attribute accuracy is weak: macro-F1 about 21, against 53–64 for hosted vision models in one published probe;
  - serving a 605 MB model on Lambda has an unmeasured cost.
- **A hosted model for Match as well:** rejected. Suggestions need many cheap, repeatable judgments: Swap rounds, and proving that a short day has no more Outfits. Per-call latency, per-call cost and answers that vary between calls don't fit that.

## Consequences

- **Two deployables:** the app and the NestJS backend. No Python runs on the proof path.
- **Pure judgments over Details:** every judgment except working out Details is a pure function of Details. A correction steers every judgment at once (§3.1), and the judgments keep no derived data.
- **One module for the pure judgments:** the Outfit structure rules, Match and Warmth form one stateless module, Outfit rules. Inside it, each rule set keeps its own tests and its own version. Working out Details stays a separate module, because it is the one place that calls an outside AI service.
- **Match's ceiling:** Match is only as good as the Details value lists and Details accuracy. The Details yardstick (§9) becomes the most important one.
- **An outside service for every new Item:** consent, the processing region and the provider's model lifecycle all matter.
- **The Match yardstick no longer fits:** §9 measures Match by AUC on Polyvore Outfits, which rules can't meet by design. The yardstick is reopened in the design map's Judgments ticket, and replaced on 2026-12-09 by Outfits from the real Closet labelled wearable or clashing ([ADR 0011](0011-judgments-measured-on-our-own-labelled-sets.md)).
