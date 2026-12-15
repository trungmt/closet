---
status: accepted
date: 2026-12-09
---

# Judgments take the whole Item by id and answer with versioned verdicts

Every judgment's interface takes the whole Item: its id, the id of the photo it should read, and the Details in force. Every answer carries the version that produced it. Item reading works out every Detail a photo shows, through readings that each have their own id and their own budget of Bedrock requests. Outfit rules answers three questions with veto rules over the whole Outfit, with no score and no threshold. HANDOFF §11.2 makes the interface of every part a one-way door, so these interfaces are fixed now; what sits behind them may change (two-way doors). Decided in the design map's Judgments ticket (the user, 2026-12-09).

## Why

- **The inside can be replaced and released alone** (HANDOFF §11.5 point 3).
  - A learned Match under DD-1 needs the photo and the Item. It receives the same ids, looks up its own features, and no caller changes.
  - Passing ids costs almost nothing, even though the first versions read only Details.
- **Photos never change, so their id is their version.**
  - Every photo is written once: the upload's `If-None-Match: *` already enforces this for the original.
  - A new photo, such as a cutout made again, gets a new id.
  - The Item's revision in Closet already covers changes to Details. A photo revision would version something that never changes.
- **A reading started by a correction bred race rules that weren't worth their cost.**
  - A Category correction would have started a new Bedrock call while another might be running. That needed a supersede rule, a cost for every superseded run, and a test for each case.
  - Reading every Detail the photo shows, whatever the Category, removes the need. Closet decides on read which Details apply.
- **Match is a veto, not a score.**
  - The product has no ranking (HANDOFF §3.3, §4.2), so a score would have no caller.
  - Veto rules let "prove these are all" (§4.4) try every combination.
  - Judging the whole Outfit keeps HANDOFF §3.3's wording, and leaves room for a whole-Outfit model such as OutfitTransformer.

## Considered options

- **Pass the photo's bytes to every judgment.** Outfit rules would carry data it never reads, and a learned Match would still want its own features keyed by photo.
- **A revision per photo.** Rejected once photos were made write-once.
- **Read again when the user corrects the Category, with the correction given to the model.** This fills Details that become applicable, such as Neckline when a Skirt becomes a Dress. It was dropped for the race rules above. Its cost: when the model misreads the Category, the other Details may be read less well, and the user corrects them.
- **Pairwise Match in the interface,** with cached pair scores (the Type-Aware shape). It would expose an inside detail, and no pairwise model with weights exists. Rules may still look at pairs inside.
- **Outfit rules as a single "judge this Outfit" call,** with the combinations built by callers. The combinatorics would then sit in Daily Outfits and again in Should I Buy.

## Consequences

- **Item reading:**
  - **Input:**
    - the kept photo, which the phone re-encoded (about 2048 px, no metadata);
    - the kind of photo: the first version accepts only the user's own photo of one Item, laid flat or hung;
    - the corrected Details. The first version leaves corrections out of the prompt, and Closet makes them win on read.
  - **Output,** one of:
    - Details from the fixed lists, blank when unsure;
    - "several pieces";
    - a turn-away with a reason from a fixed list. A turn-away for "outside the Supported Categories" carries the Details it saw.

    Every output carries the reader version: the model, the prompt and the version of the value lists.
  - **Errors:**
    - A result is a verdict and is never retried.
    - Only a real error counts as an attempt: Bedrock failing, a timeout, or an answer that can't be read.
    - A value outside the lists is left blank and costs no attempt.
- **Readings** ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md) holds the mechanism):
  - Each reading has a `readRunId`. A reading starts only from the upload, a backfill wave or the runbook's reopen; a correction never starts one.
  - A reading sends at most 5 Bedrock requests.
  - A reading writes the worked-out value of every Detail while it is current and its worker holds the claim. What is shown comes from the correction when there is one.
  - Values that change apply from the next Swap or the next day, like a new rule set.
- **Outfit rules** answers three questions:
  1. The good-enough Outfits from given Items, as a set the caller can count and draw from at random, excluding Outfits already shown. It is not a list that must fit in memory.
  2. Whether a given Outfit is still good enough, and if not, which rule turned it down.
  3. With one thing locked in (an Item or a Candidate): the Items that appear in at least one good-enough Outfit with it, counted by part.

  Options: the locked thing, a feels-like range (when absent, Warmth isn't checked), and whether Accessories may appear. Every verdict names the rule-set versions. A learned challenger keeps its threshold inside its own version. Outfit rules receives photo ids but reads no photo.
- **A blank Detail never rules an Outfit out.** An Item without a Category plays no part and isn't suggested, whether it is pending or its Details failed.
- **What crosses to Bedrock:**
  - Only the photo and the instructions with the value lists go out. Nothing that identifies the user goes with them.
  - Only validated values are kept. The raw answer is neither kept nor logged.
  - The route must keep nothing. The start-up check proves only the source Region's setting, so a cross-Region route is used only once AWS's documents confirm it.
  - Token counts per request are recorded so that the real cost is known.
- **Room for later:**
  - **The cutout** is its own interface. Its adapter may run on the phone or inside Item reading. The original and the cutout are separate write-once photos.
  - **Likeness** is its own stateless module over whole Items.
  - **"Several pieces"** leaves room to locate each piece later (seam 1).
  - **The kind of photo** leaves room for worn photos and screenshots (seam 2).
- **Two-way doors behind these interfaces,** recorded in `DESIGN.md` rather than here:
  - the first Match rules;
  - the first Warmth.

  The Bedrock model gets its own decision record when the build chooses it.

**2026-12-10, amended by The Suggestion engine:** the draw joins Outfit rules' interface.
- **The good-enough set offers "draw up to n, excluding these Outfits".** The draw gives the n Outfits different Tops or One-pieces, and on a cold day different Outerwear, when the Items allow. The caller passes in the random source, so tests can fix it.
  - Daily Outfits and Should I Buy draw the same way, and only Outfit rules knows which Bottoms go with which Top.
  - Daily Outfits keeps everything with state: the sets, the rounds and the Outfits shown.
- **A cold day is decided inside Outfit rules,** from the feels-like range against a versioned threshold in Warmth's rule table. On a cold day every Outfit has Outerwear.
- **When Outfit rules splits** into Match, Warmth and the structure rules, the set and its draw stay with the part that brings the rules together. Callers see no change.
- **Two-way doors behind the interface,** recorded in `DESIGN.md`:
  - the set is never stored and its Outfits are never all listed;
  - the draw goes part by part, each Top or One-piece (Outerwear on a cold day) with the same chance.
