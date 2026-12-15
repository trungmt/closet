# Design debt

This register lists the places where the design deliberately chose an easier option over the one that would serve the product best. Each entry records what was given up, when to look again, and the original direction to start from.

A design debt is a choice in the design, not a shortcut in the code. Shortcuts go in the tech-debt log under the patch rule ([HANDOFF](../HANDOFF.md) §11.3). The two stay apart: a design debt may live for years with its revisit triggers, while a shortcut must go, and no fake is left when the first user starts. The tech-debt log is [`docs/tech-debt.md`](tech-debt.md), decided in the design map's ticket How agents and documents work during the build.

## DD-1: judgments by a hosted model and rules, not self-hosted learned models

- **Decided:** 2026-12-08, while drawing the macro shape. Decision record: [ADR 0001](adr/0001-hosted-model-and-rules-for-judgments.md).
- **Chosen:**
  - Details are worked out by a hosted vision-language model (Amazon Bedrock, retention none).
  - Match and Warmth are written rules over Details. They sit with the Outfit structure rules in one stateless module, Outfit rules.
  - There is no Python worker.
- **Better in principle:** judgments that look at the photo itself, so Match can see shade beyond the colour list, texture, silhouette and proportion, and run cheaply on our own servers.
- **Given up:**
  - **Match sees only Details values:** one of 34 colours and one of 24 patterns. An Item that is Colorful or has a multi-colour pattern can only pass.
  - **Match's quality is capped by Details:** it can never be better than the Details it reads.
  - **Every new Item depends on an outside service:** a cost per photo, the provider retiring models, prompts that drift when the model changes, and where the photo is processed.
  - **Less machine-learning depth** to show in interviews.
- **Planned trial, after the MVP:** the user will finish the simple MVP first, then try the learned route as a challenger at a time not yet set. The trial measures each pair side by side on the labelled sets the MVP already keeps for §9. A challenger that wins under "How a challenger wins" replaces the current version for its judgment, through a new ADR. The two trial plans are kept as closed tickets on the design map:
  - Does FashionCLIP beat a hosted vision model at working out Details?
  - Does OutfitTransformer beat written rules at judging Match?
- **Revisit sooner** if any one of these holds:
  - Outfits labelled from the real Closet show that the rules pass clashes the user rejects, or the weekly conversation keeps reporting Suggestions that "seem random", and tuning the rules doesn't fix it.
  - The Details yardstick (§9) is missed with every hosted model tried, or the cost per photo or the provider's terms stop fitting.
  - Should I Buy needs what Details can't give: cutting clothes off a person (§11.8 seam 3), or a likeness that needs the photo (seam 4).
  - Suggestions that take the person into account (§13) need learned representations of Items.
  - Self-hosting machine learning becomes a learning goal in its own right.

### How a challenger wins

A challenger is, for example, a self-hosted Details model or a learned Match. It replaces the current version only when all of the following hold. The numbers were confirmed in the design map's Judgments ticket (the user, 2026-12-09), and the sets are those of [ADR 0011](adr/0011-judgments-measured-on-our-own-labelled-sets.md).

1. **Same sets, side by side:**
   - Measure both versions on the same fixed sets: labelled photos, and Outfits from the real Closet labelled wearable or clashing.
   - Run the current version twice to learn the noise.
   - Choose thresholds and prompts on a separate part of each set, never on the part that is scored.
2. **Better by more than the noise:**
   - **Details:** Items needing no correction of Category or Color go up by at least 10 points, and by more than the gap between the current version's two runs, or reach 8 in 10 where the current version doesn't. The scored part holds only about 30–40 photos, so 5 points would be under two photos, inside the noise.
   - **Match:** at least 10 more points of clashing Outfits rejected, while the share of wearable Outfits that pass stays at least as high as now, and at least 95% (§3.3 is lenient).
3. **Every constraint still holds:**
   - Suggestions within 3 seconds on 99% of mornings.
   - Monthly cost under US$20, with room left.
   - A service that works out Details or judges Match keeps nothing (§7).
   - A new outside service or country is written into the privacy policy and announced in the app first, as DD-4 allows. A new purpose waits until purposes can be added after sign-up (§7, §11.8 seam 8).
   - Released alone, with no other part or interface changing (§11.5 point 3).
   - A winning Details challenger is a new reader version, so it brings a backfill wave within its budget ([ADR 0008](adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md)).
4. **Worth what it adds:** an ADR weighs the margin against the new moving parts. A new deployable such as a Python worker needs a margin that justifies it.

### The original direction, to start from when revisiting

**Shape**
- A third deployable: a stateless Python worker. It never touches the database.
- Everything that depends on a model lives in the worker under one version: the labels, the text built from Details, the encoders, the compatibility model and its threshold. The worker refuses features made by another version.
- The backend keeps the data and stays model-agnostic: it stores features as opaque values tagged with a version.
- Changing a model then means releasing the worker alone (§11.5 point 3).

**Where derived data lives**
- Data whose shape the product fixes, such as Details, lives with the Item, in Closet.
- Data whose shape a model decides, such as vectors and remembered verdicts, lives with that model's judgment.
- Match leaves Outfit rules and becomes its own module the moment it holds data.

**Details**
- Zero-shot FashionCLIP 2.0 against the value lists.
- Marqo-FashionSigLIP is worth comparing: it is Apache-2.0, retrieves better, and has an int8 image encoder of 94 MB.
- Measure either against a hosted model on the same labelled photos.

**Match**
- OutfitTransformer on frozen FashionCLIP. Two community builds publish weights:
  - bigohofone: MIT code, no licence for the weights;
  - FlorindoDev: no licence.
- Both self-report AUC 0.92 on the disjoint split and 0.95 on the nondisjoint split. Neither number has been verified.
- Two stages:
  1. **Per Item:** an image vector plus a text vector built from the Details in force. A Details change reruns only the cheaper text encoder; a new photo reruns the image encoder. Match keeps these features, keyed by Item, photo id (photos are write-once, [ADR 0010](adr/0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)), Details revision and model version.
  2. **Per Outfit:** a small transformer reads the Items together and scores the whole Outfit. The score is compared with the version's threshold. The score never leaves Match, because the product has no ranking.
- Item text means corrected Details can steer Match. One preprint reports that adding colour and material words raised FITB from 67.4% to 71.2%.

**Suggestion engine for a learned Match**
- The number of combinations grows multiplicatively: 38 Items make 4,585 Outfits, and 100 Items make 155,760. So don't work out every Outfit ahead of time.
- Judge on demand, as below. A full search happens only on short days, and the base-first rule keeps it small there.
  1. Draw random lots of Items per part.
  2. Judge the base first, under a proposed rule: an Outfit whose base isn't good enough is never good enough.
  3. Only then add the optional parts.
  4. Remember the day's verdicts.
- Draw a base first, then its optional parts. A base with many Outerwear and Shoes variants then doesn't crowd out the others.
- If the Swap yardstick is missed, the fallback is a weighted random draw.
- **The pairwise alternative** (the Type-Aware shape):
  - Pair scores are cached, and an Outfit is the average of its pairs.
  - A changed Item recomputes only its own pairs.
  - No pairwise model with weights exists. Test whether OutfitTransformer, scoring pairs and averaging them, comes close to its whole-Outfit AUC.

**What the Match spike would measure**
- Milliseconds per Outfit on a CPU.
- The share of combinations that pass on a real Closet.
- Pairwise against whole-Outfit scoring.
- The effect of adding Detail words to the Item text.

**Measurement and licences**
- **Polyvore Outfits:**
  - access is gated, and its terms contradict each other;
  - trust the disjoint split over the nondisjoint one;
  - add Outfits labelled from the real Closet alongside it.
- **Licences that matter at launch:**
  - rembg's default model, RMBG-2.0, is non-commercial;
  - DIS5K is non-commercial;
  - DeepFashion is non-commercial;
  - FashionCLIP's card says it was "not developed for model deployment".

**Sources:** Pretrained models research, `AI/fashionclip-and-type-aware-model.md` (kept with the design phase's history, outside this repository), and the macro-shape grilling of 2026-12-08 in The macro shape.

## DD-2: no batch capture with the camera on the iPhone PWA

- **Open again:** 2026-12-14. The app is a web app once more ([ADR 0019](adr/0019-a-responsive-web-app-in-react-and-vite.md)), on every phone, so this entry holds again, on Android too. The browser's file input picks many photos at once from the gallery, or opens the system camera for one photo at a time. A camera screen of our own (`getUserMedia`) is the original direction below.
- **Repaid:** 2026-12-09. The PWA was dropped ([ADR 0004](adr/0004-native-expo-builds-android-first.md)), so native builds arrive before the first user, one of the revisit triggers below. Batch capture with an Expo camera screen returns to the MVP as HANDOFF §3.4 describes. The entry is kept for the record.

- **Decided:** 2026-12-08, with [ADR 0002](adr/0002-expo-shipped-as-a-pwa-before-launch.md).
- **Chosen:** on the PWA, Items come from the photo library, with many photos picked at once. A single photo can be taken through the browser's own picker. HANDOFF §3.4 asks for taking the whole batch with the camera first and adding it in one go; that capture comes later.
- **Better in principle:** an in-app camera that takes photo after photo, then adds the batch, so the user never leaves the app between Items.
- **Given up:** setup takes a step more. The user photographs the Items with the phone's camera app first, then picks them. The 15-minute setup yardstick (§9) may suffer.
- **Revisit when** any one of these holds:
  - the setup yardstick is missed, or the first user finds capture slow in the weekly conversation;
  - the native builds arrive at launch;
  - the developer tries batch capture on Android first, either in a native Expo build or in a custom web camera.
- **The original direction:** batch capture in the app, as §3.4 describes. Natively that means an Expo camera screen. On the web it means a custom camera (`getUserMedia`), whose behaviour in an iPhone PWA is still to be checked.

## DD-3: Better Auth for sign-in, not Identity's own token check

- **Decided:** 2026-12-09, in Identity and accounts. Decision record: [ADR 0005](adr/0005-sign-in-with-better-auth-and-native-id-tokens.md).
- **Chosen:** Better Auth, an MIT library, inside the Identity module. It checks Google's ID token, keeps sessions in Identity's schema, and provides the test helpers.
- **Better in principle:** Identity checks Google's ID token itself with a standard library and keeps its own small session table. There is no young dependency, and every line is understood.
- **Given up:**
  - Building the token check and sessions by hand, which is how the developer would learn them best.
  - **Taken on:**
    - a young dependency with 49 security advisories, 4 critical, most of them in 2026;
    - a community NestJS module with one maintainer (only for wiring; the guard is our own);
    - defaults that must be turned off (provider tokens are written unencrypted unless stripped);
    - no tested route over the Aurora RDS Data API. *Gone since 2026-12-09:* Postgres runs on Neon over the standard protocol ([ADR 0006](adr/0006-postgres-on-neon-over-the-standard-protocol.md)).
- **Revisit when** any one of these holds:
  - a critical advisory isn't patched within days;
  - Better Auth's tables can't be kept in Identity's schema on the local slice ([ADR 0009](adr/0009-module-data-access-drizzle-roles-and-migrations.md)). This replaces "Better Auth can't run over the Data API", which no longer applies;
  - Better Auth or the NestJS module is abandoned;
  - the developer wants to learn auth by building it.
- **The original direction:** option A in the Identity grilling. Identity verifies the ID token's signature against Google's published keys, and its issuer, audience and expiry, with a standard library, then keeps its own sessions. It sits behind the same Identity interface. Links already keep Google's `sub`, so every Account survives the switch.

## DD-4: a GDPR-style privacy baseline until launch, not Vietnamese law in full

- **Decided:** 2026-12-09, by the user, in Identity and accounts (Q12). The app is an unpaid side project at the MVP stage, and the aim is to learn the practice of international companies (GDPR, CCPA, PDPA), not to let stricter local rules slow the design.
- **Chosen,** in HANDOFF §7 and §11.2:
  - **Kept as the baseline:**
    - only the minimum is kept (the email and the provider's `sub`; no names, pictures or Google tokens);
    - the isolation tests;
    - `forget(account)` and deleting the account in the app (the stores require it at launch anyway);
    - our own backups and logs expire within 30 days;
    - services that work out Details or judge Match keep nothing;
    - telemetry never holds Closet contents;
    - the 72-hour leak email and the consent record.
  - **Relaxed:**
    - **Outside services** are asked to delete one account's data at once, and finish on the schedule they publish under their data processing terms, even beyond 30 days. The privacy policy names each one. Examples: Firebase backups clear within 180 days; the Expo push service documents no deletion.
    - **Consent:** the user accepts the terms and privacy policy once, which covers the Closet. Only the optional purposes (Wear history, Help improve the app, later Should I Buy) get their own tap. Location still goes through the phone's prompt.
    - **The four-week conduct rule is dropped.** A new outside service, country or wording is written into the policy and announced in the app.
    - **The 18+ check is a statement** at sign-up. No birth date is asked.
    - **Replaying tombstones after a backup is restored** is designed now and built later. Until then, a restore re-runs the pending deletions from the tombstones by hand.
- **Better in principle:** Vietnam's Law on Personal Data Protection (91/2025/QH15) and Decree 356/2025/ND-CP followed in full from the first user, as HANDOFF §7 first said.
- **Given up:**
  - a promise that every copy everywhere is gone within 30 days;
  - consent per purpose for the Closet itself;
  - a checked birth date;
  - a guard against outside services changing during the first four weeks;
  - automatic tombstone replay before the first user.
- **Revisit when** any one of these holds:
  - the launch in Vietnam, or Vietnamese versions of the terms;
  - charging for anything;
  - opening the app beyond the invited testers;
  - a store review or a user asks for it;
  - a job target needs Vietnamese compliance.
- **The original direction (HANDOFF §7 and §11.2 as of 2026-12-08), in short:**
  - **Rules:** Vietnam's PDP Law and Decree 356, with penalties under Decree 330/2026/ND-CP, plus both stores' rules.
  - **Consent:** one consent screen at sign-up gives each purpose, the Closet included, its own line and its own tap.
  - **When the promise changes:** a new purpose, outside service or country needs the user's tap before anything goes to it. A rule of conduct allows no new outside service, purpose or country, and no change to the wording, until purposes can be added after sign-up.
  - **Age:** a birth date is asked at sign-up, checked, and not kept.
  - **Deletion:** every copy, at outside services and in backups included, is gone within 30 days, and the app shows that date. A service holding per-account data (sign-in, push, email) can delete one account's data.
  - **Before the first user:** tombstone replay after a restore is built and drilled.

## DD-5: the Morning reminder is sent at most once, and may be lost

- **Decided:** 2026-12-09, by the user, in Backend building blocks. Decision record: [ADR 0008](adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md).
- **Chosen:**
  - The reminder's worker drops a job that arrives more than 30 minutes after its original scheduled time.
  - It then claims the day's send through a unique (account, local date), and sends.
  - A worker that dies between claiming and sending loses that morning's reminder; no other worker can send it.
- **Better in principle:** the claim records "claimed, not sent". A worker that finds a claim with no send inside the 30-minute window sends it, and a send is marked done only once the push service accepts it. A reminder is then lost only when the push service itself fails.
- **Given up:** on rare mornings (a crash or timeout in a few milliseconds' window), the user gets no reminder. The Morning reminder's counts (HANDOFF §9) then undercount by that morning.
- **Revisit when** any one of these holds:
  - the first user reports a missing reminder, or telemetry shows claims without sends;
  - the app has more than a handful of users;
  - the reminder starts to carry something the user relies on beyond a nudge.
- **The original direction:** as under "Better in principle". The claim and the send become two recorded steps. A claim older than a minute without a send may be taken over within the 30-minute window, and the push call is made idempotent with the (account, local date) key where the push service allows it.

## DD-6: past days' Suggestions are removed at the account's next visit, not when the day ends

- **Decided:** 2026-12-09, by the user, in Data ownership, isolation and readiness for deletion. Decision record: [ADR 0013](adr/0013-data-kept-ready-for-deletion.md).
- **Chosen:** Daily Outfits removes the days before today when the account next opens the app. Those days hold the Occasion, the set in view, its Swap position and the Outfits shown, as Item ids.
  - The app sends its local date, so Daily Outfits needs no time zone to know which days have passed.
  - An account that stops visiting keeps its last days until it returns or is deleted.
- **Better in principle:** HANDOFF §4.2 as first written: Suggestions not chosen aren't kept once their day has passed. An hourly sweep would remove every account's past days, whether or not the app is opened.
- **Given up:** for an account that stops visiting, up to seven days of Item ids and Occasions outlive their day. They hold no photo and no Details.
- **Why not now:**
  - The sweep would need a role that deletes across accounts in Daily Outfits. That is much wider than `closet_sweep`, which only reads a few columns ([ADR 0012](adr/0012-accounts-kept-apart-by-row-level-security.md)).
  - The end of a day depends on each account's time zone. Daily Outfits doesn't keep one, and Messages has one only when the Morning reminder is on.
- **Revisit when** any one of these holds:
  - the app opens beyond the invited testers;
  - the privacy policy has to promise removal at the end of the day;
  - Daily Outfits gains a sweep across accounts for another reason.
- **The original direction:**
  - a SELECT-and-DELETE role for Daily Outfits' sweep, limited to the rows of days;
  - the end of each day worked out from a time zone kept per account.

## DD-7: credentials are rotated by hand, not on a schedule

- **Decided:** 2026-12-10, by the user, in Platform and delivery (Q8). Decision record: [ADR 0016](adr/0016-environment-built-from-terraform-and-rebuilt-from-nothing.md).
- **Chosen:** the database roles' passwords and the other secrets sit in Parameter Store, and a runbook changes them:
  1. raise the write-only version in Terraform;
  2. re-run the platform migration;
  3. let the functions pick up the new values at their next cold start.

  Nothing rotates them on a schedule.
- **Better in principle:** automatic rotation on a schedule, with no failed requests while it happens.
- **Given up:** a credential stays valid until someone runs the runbook, so a leaked one keeps working until then.
- **Why not now:**
  - Secrets Manager's managed rotation costs US$0.40 a secret, about US$5–6 a month for thirteen or more secrets, over a quarter of the cap. It needs a rotation function of our own for Neon's roles anyway.
  - A Postgres role has one password. Rotating it without failures means two login roles per module role, alternated, which doubles the roles in [ADR 0009](adr/0009-module-data-access-drizzle-roles-and-migrations.md).
- **Revisit when** any one of these holds:
  - a credential may have leaked (rotate at once, by the runbook);
  - anyone besides the developer gets access to the repository or the accounts;
  - the app launches.
- **The original direction:** each module role gets two login roles, each granted the module role. A scheduled pipeline rotates the one not in use, publishes it to Parameter Store, and switches functions over at their next cold start.

## DD-8: a Swap loses the set it replaces; there is no going back to earlier sets

- **Decided:** 2026-12-10, by the user, in The Suggestion engine (Q5): "Ko có đi tới đi lui, swap là mất vậy thôi. Đừng làm phức tạp."
- **Chosen:** Daily Outfits keeps only the set in view and the Outfits shown this round. A Swap draws a new set and the old one is gone.
- **Better in principle:** HANDOFF §4.2 as first written. The user can go back to earlier sets, so liking one of three and swapping away doesn't lose it.
- **Given up:** a liked set that was swapped away comes back only when the day's round of Swaps comes round again. In a large Closet that effectively means not that day.
- **Why not now:**
  - Going back needs every set of the day kept in order, a position, and both Back and Swap moving through the kept sets.
  - Each kept set must be checked again when it comes back into view.
  - Both kinds of request also need their own race rules.
- **Revisit when** any one of these holds:
  - the weekly conversation hears that a liked Outfit was lost to a Swap;
  - the median number of Swaps before a Choice is above 2 (HANDOFF §9);
  - swapping one Suggestion or pinning an Item (HANDOFF §13) is built, since those also change how sets are kept.
- **The original direction:**
  - Keep every set of a day in order, each Outfit with the inputs it was judged with.
  - Back moves the position back, and a Swap from an earlier set moves forward through the kept sets. Only a Swap from the last set draws a new one.
  - A set coming back into view goes through the same check as the set in view.
  - Back and Swap each name the position they move from, so a repeated request moves once.

## DD-9: consent and telemetry are decided after the local slice, not before the first slice

- **Decided:** 2026-12-10, by the user, while working the design map ("Mình muốn đến local slice nhanh nhất, các phần nào ko phải local slice có thể làm sau"). The first map's destination was redrawn, and the rest moved to the map After the local slice.
- **Chosen:** these are decided after the local slice is accepted, before the steps that build them:
  - consent per optional purpose and its record;
  - telemetry (its tool, metrics and alerts);
  - the shape check of HANDOFF §11.5 point 4.

  The local slice keeps only a logging rule: one logger, and log lines with ids, counts, durations and error kinds, never a body, a Detail, a photo key or a token.
- **Better in principle:** HANDOFF §11.2 as first written. Every one-way door is decided in the macro design before the first slice, so nothing built later can force a change to what the first slice built.
- **Given up:**
  - The shape check runs after the local slice. A seam that forces a change to an interface the slice built is found later, and the fix touches built code instead of paper.
  - Telemetry's design can no longer shape the local slice's logging beyond the rule above.
- **Why not now:**
  - The local slice touches no optional purpose: working out Details is covered by the terms, accepted once (DD-4). So it has no consent check to get wrong.
  - Telemetry with alerts and the consent screen are built after the proof path anyway (HANDOFF §11.5, §11.6), and HANDOFF already checks point 4 when the proof path passes.
  - Reaching the local slice sooner is worth more to the developer now than deciding work it doesn't build.
- **Revisit when** any one of these holds:
  - a ticket of the local slice needs a consent or telemetry decision;
  - the shape check finds an interface of the local slice that must change;
  - the local slice is accepted. Then the map After the local slice starts.
- **The original direction:** decide every one-way door in §11.2, and check §11.5 point 4 on paper, before the first slice. The tickets for it are Telemetry that never holds a Closet, Consent and outside services and Checking the shape against every intent and seam, with their comments.

## DD-10: uploads run while the app is open and resume when it returns, not in the background

- **Decided:** 2026-12-10, by the user, in The local slice, after the research The app on Android during the local slice.
- **Chosen:**
  - The app uploads a batch only while it is open, from a queue kept on the phone.
  - Every step is idempotent: the uploadId, a 412 meaning "already uploaded", and `complete` called again.
  - When the app returns or restarts, the queue resumes where it stopped.
  - The screen stays awake while a batch uploads.
  - The hourly sweep completes any photo that arrived without `complete` ([ADR 0008](adr/0008-background-work-on-sqs-and-eventbridge-scheduler.md)).
- **Better in principle:** the batch keeps uploading when the screen locks or the user switches apps, so the user can add 20 photos and walk away.
- **Given up:**
  - On Android 14 and later, the system freezes a cached app about 10 seconds after it leaves the screen and closes its connections. A batch left in the background stops until the app is opened again.
  - A user who never reopens the app leaves photos on the phone. Signing out wipes the phone, queue included.
- **Why not now:**
  - Expo has no background upload on Android. `expo-file-system`'s background session is iOS only.
  - Google's path for an upload the user starts is a user-initiated data transfer job (Android 14+), or a foreground service. No maintained library does either, so it means writing a native Kotlin module and its Expo config plugin.
  - That is app-side native work, outside the backend focus (HANDOFF §2). A batch of about 20 photos over Wi-Fi takes seconds while the app stays open.
- **Revisit when** any one of these holds:
  - the first user's setup yardstick (15 minutes, HANDOFF §9) is missed because uploads were interrupted;
  - the iPhone step, where `expo-file-system`'s background session exists;
  - an Expo module or maintained library offers background uploads on Android.
- **The original direction:**
  - **Android:** a user-initiated data transfer job, or a `shortService` foreground service (about 3 minutes) for a short batch. Either needs its own notification.
  - **iPhone:** a background `URLSession` through `expo-file-system`.
  - **Contract:** the same upload contract, unchanged.
- **Amended 2026-12-14** by [ADR 0019](adr/0019-a-responsive-web-app-in-react-and-vite.md): the app is a web app, and its queue lives in IndexedDB. The choice stands, for a new reason: a web page has no background upload that works in every browser. The Android and Expo reasons above, and the original direction's native paths, apply only if a native app returns.

## DD-11: no staging; a release goes from CI straight to prod

- **Decided:** 2026-12-14, by the user, after their mentor reviewed the plan, together with [ADR 0020](adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md).
- **Chosen:**
  - Two environments: the developer's computer and `prod`.
  - CI runs every check and the full flow test against the Compose environment ([ADR 0021](adr/0021-local-environment-on-localstack.md)).
  - The image that passed is the one deployed to prod. Undoing a release runs the previous image.
- **Better in principle:** a `staging` environment on real infrastructure that every release passes through first ([ADR 0015](adr/0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md)).
- **Given up,** from ADR 0015's own list:
  - infrastructure changes, IAM included, take effect in prod first;
  - migrations meet Neon first in prod;
  - no automated end-to-end test runs on real S3, SQS, IAM and Neon before prod;
  - the rebuild drill ([ADR 0016](adr/0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)) has no copy to rebuild, so it needs a temporary environment each time.
- **Why not now:**
  - On EC2, staging is a second instance that runs all month, about US$13–21 more (research 04). On Lambda it cost about US$0.07.
  - There are no users yet, so a bad release hurts only the developer.
  - The mentor's advice: add it when it is needed.
- **Revisit when** any one of these holds:
  - before the first user starts;
  - a release breaks prod in a way a staging run would have caught;
  - a migration fails on Neon in prod.
- **The original direction:** [ADR 0015](adr/0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md): `staging` on every merge, prod promoted by a `release-N` tag, separate deploy roles for each environment. [ADR 0016](adr/0016-environment-built-from-terraform-and-rebuilt-from-nothing.md): the rebuild drill on `staging`.
