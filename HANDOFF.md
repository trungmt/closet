# Closet app: hand-off to the design phase

This hand-off moves the closet app from intent discovery to design. It holds the sharpened intents and is written for the agent that will draw the system's macro shape and pick the proof path. Every product decision is made. The facts still open, and the questions left to the design phase, are in §16.

## 0. How to read this

- **Intents, not design.** This document says what the app does and what it promises. It does not choose technology, screens or architecture. Where a ticket fixed a word such as "consent screen" or a "Bought" button, the word stays, and the shape behind it is for the design phase.
- **Each decision once.** A decision is stated once, in the section it belongs to. Other sections point to it with a section mark such as §4.1. A ticket number in parentheses, such as ([09]), names the design phase's ticket that holds the decision's detail and reasons (§17 lists them). In a ticket, the notes under "Later changes" override its Answer, and this document already applies them. Rejected options and the reasons for each choice stay in the tickets, which are kept with the design phase's history, outside this repository.
- **Vocabulary.** Product terms are used exactly as [GLOSSARY.md](GLOSSARY.md) defines them: Closet, Item, Outfit, Match, Suggestion and the rest. Engineering terms are defined in §10, not in the glossary. "The developer" is the person building the app. When that same person runs it, they act as the Operator.
- **Sources.** The product map ([map]) indexed the decisions, and the product tickets ([01]–[20]) held them. Both stay with the design phase's history, outside this repository. Assets and research are evidence (§17).
- **Settled while writing this hand-off.** Where tickets disagreed, the user settled it, and each ticket concerned now records the outcome under "Later changes":
  - The app asks for a city only when it needs one (§4.1), never at sign-up. ([08]) holds over grilling round 4 of ([10]).
  - The phone's location prompt appears the first time Weather is needed. The proof path's journey (§11.5) lists what the path covers, not the order in which prompts appear ([14]).
  - Keeping every Choice as Wear history is optional and has its own consent line ([10]). This overrides "every day's Choice is kept" in ([09]).

- **Changed during the design phase:**
  - The privacy baseline in §7, §9 (Auth), §11.2 and §11.6 follows design debt DD-4 in [`docs/design-debt.md`](docs/design-debt.md), which keeps the earlier wording (the user, 2026-12-09, [D10]).
  - The Match yardstick in §9 no longer uses AUC on Polyvore Outfits: Match is written veto rules with no score, and Polyvore measures Polyvore's taste. [ADR 0011](docs/adr/0011-judgments-measured-on-our-own-labelled-sets.md) keeps the earlier wording (the user, 2026-12-09, [D12]).
  - In §4.2, Suggestions not chosen are removed at the account's next visit after their day, not when the day ends. Design debt DD-6 in [`docs/design-debt.md`](docs/design-debt.md) keeps the earlier wording (the user, 2026-12-09, [D11]).
  - The 15-minute undo in §9 covers the backend's code: the previous healthy release's Lambda versions. A change to infrastructure follows expand-then-contract, and one that breaks prod is fixed forward, outside the 15 minutes. [ADR 0015](docs/adr/0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md) records why (the user, 2026-12-10, [D15]).
  - In §4.2, a Swap loses the set it replaces: the user can no longer go back to earlier sets. Design debt DD-8 in [`docs/design-debt.md`](docs/design-debt.md) keeps the earlier wording (the user, 2026-12-10, [D13]).
  - In §4.2, changing a day's Occasion draws the whole set again, instead of replacing only the Suggestions that stop being good enough. The user asks for Outfits for another Occasion, so a fresh set is the expected answer. The other changes listed there still replace one Suggestion at a time (the user, 2026-12-10, [D13]).
  - In §11.2, the one-way doors are no longer all decided before the first slice. Those the local slice neither builds nor depends on (consent with its record, and telemetry beyond a logging rule) are decided after it, in the design map "After the local slice", worked at the design check ([`docs/design/carried-over.md`](docs/design/carried-over.md#the-design-check-between-milestones-9-and-10)). Design debt DD-9 in [`docs/design-debt.md`](docs/design-debt.md) keeps the earlier wording (the user, 2026-12-10).
  - In §11.4, an agent may also reopen the design when what was already built shows that another design would serve better, not only when a premise is wrong. It must bring evidence and a concrete proposal, and the user decides. The earlier wording allowed only a wrong premise (the user, 2026-12-10, [D18]).
  - In §11.4, while a reopen waits, the agent builds nothing until the user has checked it, unless the user allows it. The earlier wording had it go on building what the design said (the user, 2026-12-10, [D20]).
  - §11.7 now names the documents the design phase settled. The earlier wording listed four and left their form to the design phase (the user, 2026-12-10, [D20]).
  - In §11.5, the iPhone is checked before the first user starts: its step, with TestFlight internal testing and the iOS Simulator test, comes right after Weather, so problems found only on iOS show while the code is new. The earlier wording checked nothing on an iPhone before the first user started (the user, 2026-12-11, [D21]).
  - In §2, §9 and §11.5, the app is a responsive web app opened from a link in the phone's browser, not installed by scanning a QR code. The iPhone is checked in Safari, not through TestFlight. The app is released and undone together with the backend, so the phone gets an automated release before launch. [ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md) keeps the reasons; ADRs 0004 and 0017 keep the earlier direction (the user, 2026-12-14, after their mentor's review).
  - The 15-minute undo in §9 covers the backend's previous healthy image on EC2, not Lambda versions ([ADR 0020](docs/adr/0020-backend-on-one-ec2-instance-with-a-job-worker.md), the user, 2026-12-14).
  - In §11.5, the cost warning is no longer tied to US$20: the user said the cap was a guess, not a limit. The budget is set again when step 2 is planned. There is no `staging` for now: design debt DD-11 in [`docs/design-debt.md`](docs/design-debt.md) keeps the earlier direction (the user, 2026-12-14).

- **Changed during the build:**
  - In §11.7, the developer's focused hours per ticket stay in a file on their computer, not in `docs/worklog.md`. Only each milestone's total is pushed, into `PLAN.md`, when the milestone is accepted. The earlier wording put the hours per ticket in the worklog (the user, 2026-12-17, [`platform.md`](docs/design/platform.md)).

## 1. The product

People can't keep their whole Closet in their head. So a full Closet still feels like nothing to wear, and they keep repeating the same few Outfits. The app helps a person decide what to wear using only clothes they already own (the user's first statement, `intent.md`, kept with the design phase's history).

Not remembering the Closet hurts at three Moments: Daily Outfits, Should I Buy and Copy a Look.

- **The first user** is a member of the developer's family, in Vietnam, using the app on their own phone.
- **Project goals, in order:**
  1. An MVP that runs Daily Outfits end to end, and learning how to choose technology and weigh trade-offs.
  2. Feedback from the first real user.
  3. A project to show in e-commerce job interviews.
- **Learning goals:** depth in backend and fullstack work: CI/CD, cloud, observability and auth. Areas outside that focus, such as working out Details from photos and Match, still follow established practice and must be properly understood. No shallow shortcuts.

## 2. Scope

- **Designed for:** Daily Outfits, Should I Buy, and the privacy, language, success and engineering intents. The macro architecture is drawn against all of them (§11.1).
- **Built in the MVP:** Daily Outfits only. Should I Buy is designed but not built.
- **Deferred:** Copy a Look (§6). The design need not be checked against it.
- **Built before the first user starts:** everything §3, §4, §7, §8 and §9 promise, except ([20]):
  - Should I Buy and what serves only it (the Candidate, Bought, its consent line, selfies): designed, not built;
  - Copy a Look and images of a Look: deferred;
  - export, and deleting the account without the app: before a second user (§11.8);
  - a second language, and the app's release through the stores: at launch (§11.8);
  - the demo account and sample Closet for interviews: after the MVP;
  - the later extensions (§13) and the launch obligations (§14).

  §11.6 gives the build order after the proof path, not the scope.
- **Platforms:** the MVP runs on both iOS and Android. Until launch no app store is used: the app is a web app, opened from a link in the phone's browser (§11.5, [ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md)).
- **Focus:** the backend comes first in the design and the build ([20]).
- **Standing constraints**, set while charting ([map]):
  - The shape serves many users, though the MVP has one.
  - A user never has to photograph their Closet again when a later Moment ships, a Category is added or a part's limit is widened ([01], [06]).
  - The app only suggests. It never judges an Outfit the user put together.
  - Should I Buy takes a Candidate from a photo, never from a link.

## 3. Shared foundations

### 3.1 Items and Details

- **Only Supported Categories are Items** ([Supported Categories][categories]). The app keeps the list and the part each Category plays, and changes them only with new app versions. Each Item has exactly one Category. Underwear, socks, tights, sleepwear, homewear, swimwear, face masks, jewelry, belts, scarves, glasses, watches and suitcases are not Items ([01]).
- **The kept photo.** The app keeps the user's own photo of each Item for as long as the Item is in the Closet. Everything the app knows about the Item is worked out from that photo and can be worked out again later, which is what spares re-photographing. The picture the user sees is faithful to the real Item. The background may be tidied, but colour and shape never change and no detail is invented ([06]).
- **Eleven Details**, with their values in [Item Details][details]: Category, Color, Pattern, Material, Season, Style, Occasion, Fit, Neckline, Sleeve length and Length ([06]).
  - The app works them out from the photo. The user corrects any of them by choosing from the app's list.
  - Season, Style and Occasion hold one or more values. Every other Detail holds one.
  - The values follow the reference app (Acloset). They are fixed and change only with new app versions. Occasion has ten values ([08]).
  - A Detail applies only to the Categories it makes sense for: Shoes have no Neckline or Sleeve length.
  - Color: one per Item, with "Colorful" for many-colored Items. Stripes, prints and florals belong to Pattern.
  - Size and "spoiled when wet" are not Details.
- **A correction wins everywhere.** Every judgment that relies on a corrected Detail uses the correction, and nothing worked out later from the photo overwrites it. If the user corrects wrongly, the app still trusts the user ([06]).
- **Judgments, not Details:** Match, Warmth, and how alike two things are. The app judges them from the Details and the photo. The user can't correct a judgment directly, but steers it by correcting Details. Season covers warmth that Material can't show ([06]).
- **Needs come only from Category.** A Suspender Dress needs a Top under it, and a Bodysuit needs a Bottom. The app doesn't know whether an Item is sheer ([01], [06]).
- **Across Moments,** a Candidate gets the same Details as an Item, so it can be compared with the Closet ([06]).

### 3.2 Outfit

| Part | Category groups ([Supported Categories][categories]) | In an Outfit |
|---|---|---|
| Top | Tops | Required with a Bottom, unless the Outfit has a One-piece |
| Bottom | Pants, Skirts | Required with a Top, unless the Outfit has a One-piece |
| One-piece | Dresses / Jumpsuits | Takes the place of the Top and the Bottom |
| Outerwear | Outerwear | Optional, worn over the Top or One-piece |
| Shoes | Shoes | Optional |
| Accessory | Bags, Headwear | Optional: at most one Bag and one Headwear |

- **The base is required:** a Top with a Bottom, or a One-piece. Without a base, there is no Outfit ([01]).
- **Every other part is optional and depends on the Closet.** It appears only when the Closet holds an Item for that part that Matches the rest of the Outfit. For a Suggestion, that Item must also suit the day (§4.1) ([01], [05]).
- **At most one Item per part** ([01]).
- **Each Category always plays the part its group names.** No wearing order is recorded ([01]).
- **Daily Outfits Suggestions in the MVP don't include Accessories** ([01]).
- An Outfit is always complete and holds Items from one Closet only ([01]).

### 3.3 Match

- **Good enough or not.** An Outfit is either good enough or it isn't. Good-enough Outfits are not ranked ([05]).
- **Two halves.** Match compares the Items with each other, whatever the day, and is judged on the whole Outfit. Suiting the day is the other half; it belongs to Daily Outfits (§4.1). A Suggestion needs both ([05]).
- **General, established styling practice decides Match,** not the user's taste. When sources disagree, the Outfit passes. Only clashes that sources broadly agree on are ruled out. What Match looks at, and how that practice is captured, is for the design phase (§16) ([05]).
- **To check one Item,** lock it into the Outfit and look for Outfits whose Items Match ([05]).
- **A Suggestion carries no reason.** Showing Items that Match is enough ([05]).
- **No "third piece" rule** ([05]).

### 3.4 Building and keeping the Closet

- **Capture:** one Item per photo, laid flat or hung, never worn. The user takes the whole batch first, with the camera or from the gallery, then adds it in one go. The app works out the batch's Details after it is added, so the user never waits between photos. Only the user's own photos are used ([07]).
- **Turned away, with the reason:**
  - a photo showing several Items ("one Item per photo");
  - a photo with no clothing;
  - anything the app takes for something outside the Supported Categories. The user can keep this last kind by choosing a Category ([07]).
- **The glance:** after each batch, the user sees each new Item's picture with its Category, Color and Occasions, and fixes any of them by choosing. The other eight Details are corrected later, from the Item. The glance is not a gate. An Item joins the Closet as soon as it is added and is suggested with what the app worked out. A correction takes one choice ([07]).
- **A spoiled picture:** if tidying the background spoils a picture, the user switches it back to the original photo, background included ([07]).
- **Starting:** Suggestions start once the Closet holds 10 Items, and every Item counts, Shoes and Bags included. Before 10, the app shows progress ("7 of 10") and names any missing part ("no Bottom yet"). It does the same if 10 Items still can't make an Outfit. The threshold applies only to starting, so deleting Items below 10 later doesn't stop Suggestions ([07]).
- **Review:** the whole Closet as pictures, filtered by any Detail, with Category and Color first. Filtering by Occasion is how the user finds an Item hidden by a wrong Occasion ([07]).
- **Removal:** delete only. Deleting an Item deletes its photo, everything worked out from it, and its share of the Wear history ([07], [09]).
- **A second way in** is "Bought" on a Candidate (§5).

## 4. Daily Outfits

### 4.1 A day's Weather and Occasion

- **Days:** today or any of the next six, seven in all. Each day has its own Weather and Occasion ([08]).
- **Where:** where the phone is, through the phone's location prompt the first time Weather is needed. When the app can't tell (permission refused, no fix), it uses a city the user chose. The app asks for that city only then, never at sign-up. The user can choose or change it at any time. Days ahead follow the same rule, from where the phone is when the user looks ([08]). How location is treated as sensitive data is in §7.
- **Which hours:** a fixed daytime span of about 7:00 to 19:00, the same for every user and every day, whatever time the app is opened ([08]).
- **Which temperature:** feels-like, which counts humidity and wind. Rain counts only as far as it makes the day feel cooler. There is no rain rule and no sun check ([06], [08]).
- **Suiting the Weather:**
  - Warmth belongs to each Item. An Outfit suits the temperature when its total Warmth does.
  - Without its Outerwear, an Outfit suits the warmest the span feels. Outerwear covers the coolest.
  - Outerwear is required only when the day needs it. On a day that neither needs it nor rules it out, Outfits with it and without it are both good enough.
  - Everyone is assumed to feel heat and cold the same ([05], [08]).
- **No calendar season.** The calendar never rules out an Item. An Item's Season only helps judge its Warmth ([08]).
- **What the user sees** for the day in view: the place its Weather is for, and the warmest and coolest the day feels. This describes the day; it is not a reason for any Suggestion ([08]).
- **No forecast:** the app uses the latest forecast it has for that day and flags it as possibly out of date. With no forecast at all, Suggestions rest on Match and Occasion alone, flagged as missing the Weather ([08]).
- **Occasion:**
  - Exactly one per day: Daily, unless the user picks another. Changing it takes one choice.
  - Items and days share the list of ten Occasions.
  - An Item is used on a day only when it carries that day's Occasion. The same holds for every Item in an Outfit, Outerwear and Shoes included. If no Shoes carry the Occasion, the Outfit goes without Shoes.
  - No Category is ruled out by Occasion ([06], [08]).

### 4.2 Suggestions, Swap and what stays

- **Three per day in view,** drawn at random from the Outfits good enough for that day, with no ranking. The three in one set don't share a Top or One-piece when the Closet allows. Whether an Outfit has Outerwear, on a day that neither needs nor rules it out, is part of the draw ([09]).
- **Swap** replaces all three with Outfits not yet shown that day. There is no limit. The set it replaces is gone: there is no going back to earlier sets (DD-8) ([D13]). Once every good-enough Outfit has been shown, they come round again. At the end of a round, the Outfits not yet shown are topped up with ones already shown, at random, under the same rule on shared Tops ([09], [16]).
- **When there is no Swap:** a Swap is offered only while the day has good-enough Outfits that aren't in view. A day with three or fewer has none (§4.4) ([16]).
- **What stays:** the set in view for a day stays at the same point in its Swaps across closing and reopening the app. A Suggestion is replaced only when it stops being good enough for its day. That happens when the forecast changed, or one of its Items was deleted, had its Details corrected or became Unavailable. Only that one Suggestion is replaced, without a note. Changing the day's Occasion is different: the user asks for Outfits for another Occasion, so the whole set is drawn again, as a new round of Swaps ([D13]). New Items appear from the next Swap or the next day, except on a short day (§4.4) ([09]).
- **Suggestions not chosen** are removed at the account's first visit after their day has passed. An account that stops visiting keeps its last days until it returns or is deleted (DD-6) ([09], [D11]).

### 4.3 Choice and Unavailable

- **Choice:** the user may choose one Suggestion a day, with one tap. The app never asks. The Choice is what the user sees on reopening, and the user can change or undo it at any time. A Choice can be made for a day ahead. Only Suggestions can be chosen ([09]).
- **A Choice that stops suiting its day** stays the user's, with a note that it no longer suits the day's Weather or Occasion. Deleting one of its Items undoes it ([09]).
- **Unavailable:**
  - A Choice's Top and Bottom, or its One-piece, become Unavailable from the day after the Choice's day. Outerwear, Shoes and Accessories are not affected.
  - The user can mark any Item Unavailable with one tap, and it is Unavailable at once.
  - Daily Outfits never suggests an Unavailable Item.
  - Unavailable Items sit in a list the user can see, and the user marks each one back. Any still Unavailable after seven days comes back by itself ([09]).
- **No planning across days.** The app doesn't coordinate across days ([09]).
- **What is kept of a Choice** depends on the Wear history consent (§7). Without it, a Choice is kept only until its Items stop being Unavailable. The MVP has no screen for Wear history, which belongs to the user ([09], [10]).

### 4.4 Short days

- **No check gives way.** Match, Weather, Occasion and Unavailable all hold, so a day can show three Suggestions, two, one or none ([16]).
- **The note** appears on every day with no Swap, under whatever Suggestions there are. It says these are all the Suggestions for the day.
  - **The reason it gives** is the part that is short for the day ("not enough Bottoms"). When no part is short, it says the Items left don't make more Outfits.
  - **The fixes it offers** are adding Items and marking Items back. Marking back leads to the Unavailable list and is offered only when that list holds something.
  - It does not work out which check held Items back. It does not propose changing the Occasion or correcting Details ([16]).
- **Empty places fill at once.** On a day showing fewer than three, an Outfit that becomes good enough takes an empty place straight away, whatever made it good enough. The Suggestions in view stay, and the Swap returns once the day has more Outfits than are in view. A Suggestion that stops being good enough, with nothing to replace it, leaves its place empty ([16]).
- This applies to every day in view ([16]).

### 4.5 Morning reminder

- **The only message sent while the app is closed,** apart from the two emails in §7 ([17]).
- **Off until the user turns it on.** The app offers it once, right after the first Suggestions appear, together with a time. The phone's permission prompt follows only if the user says yes. If the user declines, the app doesn't ask again. One switch in the settings turns it on or off ([17]).
- **Time:** chosen by the user. 7:00 is offered first, at that time where the user is, every day of the week ([17]).
- **What it says:** one message each morning, about today only, saying one of four things ([17]):
  - today's Choice is ready;
  - today's Choice no longer suits the Weather;
  - today's Suggestions are ready;
  - today has no Suggestions. This message opens on the note.
- **How often:** at most one a day. A forecast change after it was sent brings no second message. It is sent even on a day with no Suggestions, and it keeps coming until the user turns it off ([17]).
- **Nothing from the Closet:** no photo, Item, Detail, Occasion or place, only the kind of message and the day. For that reason it adds no consent line, and permission comes through the phone's own prompt ([17]).
- **Nothing else is sent:**
  - not when a Choice for a day ahead stops suiting it;
  - not about the Unavailable list, or an Item coming back;
  - not when a batch has been worked out;
  - no news, new features or promotions. A new Moment is introduced inside the app ([17]).

## 5. Should I Buy

- **Photos:** one photo per check: a fitting-room selfie, a photo of the Candidate on a rack or hanger, or a screenshot of a product page. It can come from the camera or the gallery. A photo with no clothing is turned away ([11]).
- **One Candidate per check.** When the photo shows several pieces, the app finds them and the user points out the Candidate. The app asks only then, and never guesses silently ([11]).
- **Which Candidates:** any Supported Category, Bags and Headwear included. Anything else is turned away with the reason; the user can keep it by choosing a Category ([11]).
- **No minimum Closet size** ([11]).
- **The answer comes at once,** with the Candidate's picture, Category and Color. The user corrects any Detail by choosing, and the answer is worked out again. Nothing gates it ([11]).
- **What the answer holds** ([11]):
  - How many Items the Candidate Matches, counted by part ("4 of 6 Bottoms, 2 of 3 Shoes"), over every part that can share an Outfit with it, Bags and Headwear included.
  - The Outfits it makes, three at a time. The user can ask for three others, drawn at random as in Daily Outfits. These Outfits may include an Accessory.
  - When nothing Matches, the part that is missing ("no Bottom Matches").
  - Its Near-duplicates.
- **How the answer is judged.** The answer uses Match only, with the Candidate locked in. It checks against the whole Closet, Unavailable Items included, and ignores Weather and Occasion. Its results are Outfits, not Suggestions ([05], [11]).
- **No verdict.** The app never says "buy" or "don't buy", and gives no score ([11]).
- **Near-duplicates:**
  - A Near-duplicate is judged from Category, Details and the photo, not by a rule on Details. How it is judged is for the design phase. The judgment leans toward warning.
  - At most three are shown, closest first, side by side with the Candidate, naming the Details that differ ("Pattern: Graphic against Solid").
  - When there are none, the app says so ([11]).
- **Keeping Candidates:**
  - Only the Candidate's cutout (the clothes, no person) and its Details, corrections included, are kept. The photo it came from is deleted everywhere once the Details are worked out.
  - The Candidate is kept with the account until the user deletes it.
  - Opening a kept Candidate works the answer out again against the Closet as it is then. No past answer is stored.
  - The user can correct a kept Candidate's Details at any time.
  - A Candidate is not part of the Closet. It never appears in Suggestions, and Candidates are not checked against each other ([11]).
- **Bought:** a "Bought" button on a Candidate asks for a photo of the Item, taken like any Item (one Item, not worn). The user can do this at home. Details the user corrected on the Candidate carry over, and the rest are worked out from the new photo. The new Item gets the usual glance, and then the Candidate is deleted ([11]).
- **Consent:** Should I Buy has its own consent line (§7) ([10], [11]).

## 6. Copy a Look: deferred

The user deferred Copy a Look until they turn it back on, after one round of questions went unanswered. Nothing about it is decided. The macro design does not cover it, and the design need not be checked against it. The capabilities it shares with Should I Buy are covered anyway, because Should I Buy needs them (§11.8): finding several pieces in one image, and working out Details from a worn photo or a screenshot.

To resume, reopen ([12]) and start from its saved first round. What other tickets decided for Copy a Look stays in their comments, unverified against any design. The one rule already settled for it is in §7: images of a Look are deleted after their answer.

## 7. Privacy

- **Rules:** until launch, a GDPR-style baseline: the data kept is the minimum, deletion reaches every store and outside service, our own copies expire on a fixed schedule, and outside services work under their published data processing terms (DD-4, [D10]). Both app stores' rules apply. Vietnam's Law on Personal Data Protection (91/2025/QH15) and Decree 356/2025/ND-CP, with penalties under Decree 330/2026/ND-CP, are followed in full from the launch in Vietnam. If data leaks, the affected users are told within 72 hours ([10]).
- **Private from other users:** nothing is public, and the MVP has no sharing ([10]).
- **Private from the Operator:**
  - The Operator never opens a user's Closet, with no exceptions. A user reporting a problem sends only what they choose to show.
  - This is a promise of conduct: the Operator has access, and the privacy policy says so ([10]).
- **What the Operator sees to run the app** (errors, usage counts) is never tied to an account. It never holds photos, Details, location or Choices. The one exception is the "Help improve the app" figures (§9), and only with that consent ([10]).
- **Private from outside services:**
  - They receive photos and data only to do the app's work: keeping the Closet, working out Details, judging Match.
  - Services that work out Details or judge Match keep nothing after answering.
  - No service trains its AI on the data, sells it, or uses it for ads.
  - Services may be outside Vietnam ([10]).
- **Where the Closet lives:** with the account, so a lost or new phone keeps it ([10]).
- **Only what is needed:** the app sees only the photos the user picks, never the whole library. It keeps only the picture, never the place and time hidden in the photo file ([10]).
- **Location** is sensitive data (Decree 356 Art. 4(1)(h)). It is used only to look up the Weather, and nothing finer than the city is kept. Processing it costs the Operator the small-enterprise exemption ([08], [10]).
- **Consent:** the terms and privacy policy hold the detail. At sign-up the user accepts them once, which covers the Closet, and each optional purpose has its own line and its own tap ([D10]). Nothing is asked again photo by photo ([10]). The English privacy policy and terms exist before the first user starts, written plainly from this section and naming each outside service chosen, its country, and how long it keeps data after a deletion. Their legal review and Vietnamese versions are launch work (§14) ([20]).
  - **Closet** (required to use the app, covered by accepting the terms): keeping the photos with the account, working out Details and judging Match. It names each outside service and its country.
  - **Wear history** (optional): keeping every Choice.
  - **Help improve the app** (optional, off unless tapped): the per-account figures in §9 ([13]).
  - **Location:** asked through the phone's own prompt the first time Weather is needed. The prompt says it is sensitive data used only to look up the Weather.
  - **Should I Buy**, when it ships: its own line, covering analysing the photo and keeping the Candidate's cutout until the user deletes it. Existing users tap it before their first photo goes anywhere ([10], [11]).
- **Withdrawing consent,** in the settings ([10], [13]):
  - Closet: the same as deleting the account. The app says so before the user confirms.
  - Wear history: past Choices are deleted, except those Unavailable still needs.
  - Location: the app falls back to the chosen city.
  - Help improve the app: collection stops, and the figures already tied to the account are deleted.
- **When the promise changes:** a new optional purpose needs the user's tap before anything goes to it. Until the user taps, the app goes on as before. A new outside service or country, or a change to the wording, is written into the privacy policy and announced in the app ([10], [D10]). If a service changes its terms to keep or train on data, sending data to that service stops.
- **The consent record** keeps what the account agreed to, when, the version and language of the wording the user saw, and when the account was deleted ([10], [18]).
- **The account:**
  - Sign-in is with Google on both platforms, and also with Apple on the iPhone. Sign in with Apple arrives with the App Store release (§11.8). Until then the iPhone offers Google only, and the first user signs in with Google. The app has no password of its own ([10], [20]).
  - Each account is reached through exactly one sign-in. Signing in with the other provider opens a different account, and nothing merges them ([20]).
  - The app keeps only the email address the sign-in gives (Apple may hide it), not the name or picture.
  - Users must be 18 or older. At sign-up the user states that they are; no birth date is asked ([D10]). Nothing else is asked at sign-up ([10]).
- **Deleting the account:**
  - It deletes the account, every photo (original and tidied), the Details and every correction, the Choices, the Unavailable list, each day's Occasion, the chosen city, the Candidates, the language last shown, and everything else tied to the account. That includes our own backups and logs, and the copies at outside services ([10], [11], [18]).
  - Everything is gone from the user's view at once, and from our own stores, backups and logs within 30 days. When deletion starts, the app shows that date. Outside services are asked to delete at once and finish on the schedule they publish, which the privacy policy names ([10], [17], [D10]).
  - The user can start it inside the app, and also without the app ([10]). Starting it without the app is built before a second user (§11.8). Until then, a first user who wants to delete without the app asks the Operator, who finds the account by the email the sign-in gave and starts the same deletion, without opening the Closet ([20]).
  - Only the consent record is kept, with nothing from the Closet, and the app says so. The email address and the language stay until the confirmation email is sent ([10], [17], [18]).
- **Email:** two duties only, sent to the address the sign-in gives. The user can't turn them off ([17]):
  - telling the user within 72 hours if their data leaks;
  - confirming that the account has been deleted.
- **Selfies and images of a Look:**
  - They are used only to answer that one question, then deleted everywhere.
  - Nothing is worked out about the person in them (face, body, size), only about the clothes. A selfie therefore stays basic personal data rather than biometric data. Other people caught in a mirror are treated the same ([10]).
- **How long data is kept:** as long as the account exists. Nothing is deleted for inactivity ([10]).
- **Owning:**
  - Seeing, exporting and deleting the Closet stay free, whatever the app ever charges for.
  - Export means everything, Candidates included, at any time, in a form that opens without the app. It is not in the MVP, but must exist before the app opens to anyone beyond the first user.
  - Until then there is no procedure for making a copy by hand ([10], [11]).
- **Automated processing** is treated as if Decree 356 Art. 10(3) applies. The privacy policy explains in plain words how Details are worked out and how Suggestions are chosen. The way out is what the app already offers: correcting any Detail, and deciding whether to wear a Suggestion ([10]).

## 8. Language

- **English only in the MVP,** everywhere the user reads: screens, Category and Detail names, the consent screen, the privacy policy and terms, the Morning reminder and the two emails ([18]).
- **One language for everything the user reads.** No surface is in a different language from the rest ([18]).
- **Adding a language means adding translations, and nothing else.**
  - What the app keeps, how it decides and how its screens behave don't change.
  - Every text the user reads can be translated, including the note on a short day ([18]).
- **Details are values from the app's lists, not words.** A new language renames them everywhere at once, and nothing is worked out again from a photo ([18]).
- **The user reads only the app's own text,** never a sentence written by an outside service, such as an AI's sentence or a weather service's description ([18]).
- **Formats follow the phone's settings,** not the app's language: temperature unit, 12- or 24-hour time, date order and first day of the week ([18]).
- **Once there are two languages:**
  - The app follows the phone's language when it has it, and English otherwise. The user can give the app a different language in the way each phone offers.
  - Sign-up doesn't ask for a language.
  - The Morning reminder and the emails use the language the app last showed the user ([18]).
- **Vietnamese arrives at the official launch,** together with the Vietnamese privacy policy and terms. Until then, the Operator invites only people who read English apps comfortably. This is a rule of conduct; the app checks nothing ([18]).
- **How Vietnamese names are chosen:**
  - Use Acloset's Vietnamese names where it has them.
  - Where it has none, follow how Vietnamese fashion shops name things.
  - Give each glossary term one Vietnamese word.
  - AI drafts the translation, and a person who reads Vietnamese checks it before release.
  - The Vietnamese policy and terms say exactly what the English ones say ([18]).

## 9. Success

- **Done as a product (gate)** ([13]):
  - The first user uses Daily Outfits on their own phone (an iPhone), opened from a link in Safari, with no app store (§11.5, [ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md)).
  - They build their Closet without the developer's help.
  - They still use it on most mornings in week 4. The four weeks start when the first user starts (§11.5).
  - The app runs smoothly: no Item or Choice is ever lost, and no morning goes without Suggestions because of the app. A Closet too small to make Outfits doesn't count against this, and neither does a short day that shows its note (§4.4) ([16]).
  - Done means these conditions are met, not that a date has passed.
- **Learning outcomes (gate)**, each one demonstrated, not just touched ([13]):
  - **CI/CD:** every change, to the app and to the backend, passes automated checks. Every change reaches the servers only through an automated release, with no manual step, and a bad release of the backend can be undone within 15 minutes. The app's release through the stores, with its undo on the phone, comes at launch (§11.8) ([20]).
  - **Cloud:** the whole environment can be rebuilt from nothing, from what is written down. The monthly cost is known and capped under US$20 for one user, with a warning before the cap is reached. Store fees are fixed costs outside the cap, recorded in a decision record ([20]).
  - **Observability:** the developer learns that something broke before the first user says so, and can tell what broke and why from telemetry alone. Telemetry never holds a photo or anything in a Closet. A few stated targets, such as Suggestions appearing within 3 seconds on 99% of mornings, are watched with alerts.
  - **Auth:** sign-in with Google, and with Apple on the iPhone from the App Store release ([20]). Automated tests prove that one account never sees another's Closet. Deleting an account reaches every store and outside service, and our own stores and backups within 30 days (§7), proven by a drill (§11.6).
  - **Weighing trade-offs:** every significant technology choice gets a one-page decision record of the options, the trade-offs and the reason. It is written when the choice is made, and reread after the four weeks with a note on whether it held up.
- **Yardsticks:** a written review at the end of week 4 checks each yardstick against what the first user said. A missed yardstick becomes the next piece of work, not a failed MVP ([13]).
  - **Setup:** from the first photo to the first Suggestion with 10 Items, glance included, in 15 minutes or less.
  - **Details:** at least 8 in 10 Items need no correction of Category or Color at the glance. Occasions don't count. This is measured on a fixed set of labelled photos in every release, and on the first user's corrections when they have consented.
  - **Match:** measured in every release on a fixed set of Outfits drawn at random from the labelled photos' Closet, each labelled wearable or clashing against a written standard ("most stylists would call it a clash"). At least 95% of wearable Outfits pass, because §3.3 is lenient. The share of clashing Outfits turned down is reported, and the first version's number is the baseline ([ADR 0011](docs/adr/0011-judgments-measured-on-our-own-labelled-sets.md)).
  - **Suggestions:** in week 4, a Choice on at least half the days the app is opened, and a median of 2 Swaps or fewer before a Choice. In the weekly conversation, complaints about clashes or the weather fall over the four weeks.
  - **Short days:** if they mostly come with Unavailable Items, the seven-day rule is too strict for the Closet ([16]).
  - **Morning reminder:** its counts tell a habit from a nudge ([17]).
- **Feedback from the first user:** mainly a short weekly conversation, about 10 minutes, with the developer taking notes. There is no feedback form or rating button ([13]).
- **The "Help improve the app" figures:**
  - What is counted:
    - whether the app was opened that day;
    - whether the day got a Choice, and how many Swaps came before it;
    - Items marked back from Unavailable;
    - corrections at the glance;
    - setup time;
    - days with fewer than three Suggestions, the part the note named, and whether any Item was Unavailable that day;
    - whether the Morning reminder is on, and whether the app was opened from it that day.
  - They are counts and times only, never which Items or which Outfit. Without this consent, the Suggestion yardsticks rest on the conversation alone ([13], [16], [17]).
- **Interviews:** the app is shown with a demo account and a sample Closet, never the first user's. The code and the decision records can be shown. Whether the repository is public is decided later ([13]).

## 10. Engineering terms

These terms are defined here, not in the glossary ([14]).

- **Proof path:** a walking skeleton. It is the thinnest slice of real Daily Outfits that runs end to end through every part of the system it crosses, on the real environment, shipped by the real automated release. Its code is kept, and the MVP grows on it. It is not a throwaway spike, and it is not the whole MVP.
- **Local slice:** the first slice. It is the proof path's journey run on the developer's computer and phone, before any real environment exists. It keeps dev/prod parity, so moving to the real environment changes configuration, not code ([19]):
  - the same kind of database as the real one;
  - photo storage behind the same interface, through a compatible emulator;
  - configuration and secrets from the environment, never written into the code;
  - the local environment itself described in files.

  It is not the proof path, which by definition is deployed.
- **Slice:** a piece of the build that ends at a real acceptance. The local slice is the first, and the proof path the second. Only accepted states go into the automated release.
- **One-way door:** a decision that can't be cheaply undone once anything is built on it. It is final from the first slice.
- **Two-way door:** a decision that can change later without changing anything around it.
- **Unproven seam:** a capability that a later need (Should I Buy, a second user, the launch) requires and that nothing built for Daily Outfits exercises. Each one is listed with the later need, the nearest thing Daily Outfits proves, and the room the shape must leave for it (§11.8). Boundaries crossed after the proof path are different: the MVP builds those (§11.6).
- **Shortcut:** a fake, a workaround, an adapter or a compatibility layer. Every shortcut is governed by the patch rule (§11.3).
- **Compile**, in the wide sense: an intermediate state builds, runs and passes its tests.
- **Bridge layer:** temporarily plugs an unfinished part into finished ones so the whole builds, and a later slice deletes it. Example: a `WeatherBridge` returning a fixed 25 °C.
- **Compatibility layer:** keeps an old shape alive beside a new one, so old callers don't break. Example: a legacy `color` field mapped to Details that record whether a value was worked out or corrected.
- **Transition layer:** exists only during a move from A to B. Examples: writing photos to both old and new storage, a `useNewMatch` flag, a script that syncs two tables.
- **Not layers:**
  - the simplest real version behind a final interface;
  - test doubles in tests;
  - a fake that meets the patch rule;
  - a one-off migration of real data after the first user starts. Keeping two shapes running side by side is a layer.

## 11. Engineering intents

### 11.1 Production-grade, macro architecture first

- **The macro architecture is drawn first,** before any slice is built. It is drawn against every intent in this hand-off: Daily Outfits, Should I Buy, and the privacy, language, success and engineering intents. Copy a Look is not covered ([14]).
- **Production-grade.** There is no "MVP just to have something" mindset ([14]).
  - Each part has a clear owner and can be improved on its own.
  - Interfaces barely change when a real part replaces a simpler one.
  - Seams stay clean and modules stay small.
  - No temporary decision forces a rebuild or a painful fix later.

### 11.2 Three tiers of decision

1. **Final from the first slice (one-way doors)** ([14], [18]):
   - sign-in and accounts;
   - keeping each account's data apart from every other;
   - what is kept about an Item and a Choice, and where, region and cross-border included;
   - consent per optional purpose, and the consent record with the version and language agreed to;
   - telemetry that never holds Closet contents;
   - release and undo;
   - the environment built from code;
   - the interface of every part.

   **Final means decided, not built.** Each is decided before the first slice that builds it or depends on it, and doesn't change after it. Consent with its record, and telemetry beyond the local slice's logging rule, are decided after the local slice, before the steps that build them (DD-9). Each is built in the step that first needs it: release and the environment on the proof path, consent and its record with the consent screen before the first user (§11.5, §11.6) ([19]).

   The first slice keeps Details so that worked-out values are told apart from corrected ones. The macro design already holds the Choice, so neither needs a migration later. The first slice also keeps every text translatable and takes formats from the phone.

   **Ready for deletion, from the first slice,** so that account deletion, built later (§11.6), is never blocked ([14]):
   - Every piece of data, derived data included (Details, Suggestions), can be found by account.
   - Every copy of our own that can't be deleted one account at a time (backups, logs, caches, old versions of a photo) expires by itself within 30 days. Per-account encryption keys destroyed on deletion were considered and are not needed.
   - Only the minimum leaves for outside services, with nothing that identifies the user unless the service needs it. A service holding per-account data (push messages, email) can be asked to delete one account's data. Its own copies may outlive 30 days on the schedule it publishes (DD-4, [D10]). Choosing a service that works out Details or judges Match means confirming it keeps nothing (§7).
   - Work running in the background never writes data for an account that has been deleted.
2. **May start as the simplest real version (two-way doors):** the inside of a judgment: working out Details from a photo, the cutout, Match, Warmth ([14]).
   - It sits behind its final interface and is measured by the final yardstick.
   - A judgment's interface takes the whole Item (photo and Details), not a chosen subset, so replacing the inside never changes the interface.
3. **Shortcuts,** only under the patch rule (§11.3). Shortcuts are never allowed in the first tier ([14]).

### 11.3 Patch rule

- Any shortcut is compared openly with the long-lived route that has a clear owner.
- It is rejected unless the repo records a bounded constraint and a removal condition. Those records go in the tech-debt log (§11.7).
- Fakes are allowed only where the real version waits on something outside the code.
- No fake is left when the first user starts ([14]).

### 11.4 Honest slices, reshape and reopen

- **Honest slices:** a slice ends at a real acceptance. Between acceptances the code need not compile. Only accepted states go into the automated release. No bridge, compatibility or transition layer exists only to keep an intermediate step running ([14]).
- **Reshape:** once the proof path passes (§11.5), the macro design is redrawn from what the slice taught, before the next slice ([14]).
- **Reopen:** at any time, an agent may stop and reopen the design instead of patching around it ([14], [D18]). It does so in two cases:
  - it finds a premise wrong (foundation, lifecycle, API, ownership);
  - what was already built shows that another design would serve better.
- **How a reopen is raised:**
  - The agent brings evidence from the code, tests or measurements, and a concrete proposal with what it improves and what it costs. The user decides.
  - The agent tells the user before building anything more. While the reopen waits, it builds nothing, other tickets included, until the user has checked it, unless the user allows it ([D20]). It never departs from the design without saying so.
  - The right to argue is for thinking, not for show. Style preferences don't qualify, and neither do choices the agent is already free to make, or a decision already argued with no new evidence.

### 11.5 The proof path

- **The journey:** the shortest thread from sign-in to today's Suggestions, the same for the local slice and the proof path ([14], [19]).
  1. Sign in with Google.
  2. Add a batch of photos.
  3. Details are worked out. The original photo is shown; there is no cutout yet.
  4. Until the Closet holds 10 Items, progress ("7 of 10") and any missing part, and the same note when 10 Items still make no Outfit (§3.4) ([20]). Once it holds 10, three Suggestions for today, with the Occasion Daily and no Weather. They rest on Match and Occasion alone and are flagged as missing the Weather, as for a day with no forecast (§4.1).
  5. The Closet as a list.

  The path ends there. The consent screen, the age check, the glance, the cutout, the Weather and its location prompt, Swap and Choice all come after it (§11.6). Google is the one provider on the path, and the one the first user signs in with ([20]).
- **Two steps** ([19]):
  1. **The local slice** (§10): the journey on the developer's computer and phone (same Wi-Fi, or an emulator).
  2. **The proof path:** the same journey on the real environment. The backend and the web app are shipped by the automated release, and the phone opens the app from its link ([ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md)).
- **Who uses it:** only the developer, on their own phone, an Android phone. It opens the app from a link in its browser, as the first user's iPhone will. No app store is used before launch. The iPhone is checked in Safari from the step right after Weather, before the first user starts ([D21], [ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md)). The first user starts when Daily Outfits is complete, with no fakes left, and the four weeks start then ([14]).
- **Learning outcomes, by step** ([13], [14], [19]):
  - **On the local slice:** automated checks on every change, to the app and to the backend; tests proving one account never sees another's Closet; a decision record written as each choice is made.
  - **Added on the proof path:** the environment rebuilt from code, its cost known, with a warning before the monthly budget; the automated release with a 15-minute undo, for the backend ([20]).
  - **Added after the proof path, before the first user** (§11.6): telemetry with alerts and no Closet contents; Details and Match measured on their fixed sets in every release, even while the first numbers are low; the deletion drill.
- **The isolation tests** ([19]): two test accounts, A and B, each with a Closet. A tries every way to reach B's things, through every endpoint:
  - reading B's Item or photo by its id gets "not found", which doesn't confirm the id exists;
  - writing into B's Closet, for example by adding B's account id to a request, is ignored;
  - A's lists never show B's Items, whatever parameters are changed;
  - B's photo links fail without permission or once expired;
  - A's Suggestions never hold B's Items;
  - a missing, expired or forged token is refused;
  - a test listing every endpoint fails when one has no isolation case.
- **When the shape counts as right** ([14]). Points 1, 2 and 4 are checked when the proof path passes. Point 3 is checked once the measurement sets exist, before the first user starts ([19]).
  1. The journey runs on the developer's phone, with the backend shipped by the automated release, with the local slice's and the proof path's outcomes in place.
  2. Every boundary the journey crosses has an automated test that runs in every release. The same holds for every later slice.
  3. The inside of one part (a fake, or the first Match) is replaced and released alone. No other part changes, no interface changes, and its measurement shows the difference.
  4. On paper, every unproven seam for Should I Buy (§11.8) and every boundary crossed after the proof path (§11.6) has its place in the macro design, and no interface the path proved has to change. A seam that would force such a change sends the design back before more is built.

### 11.6 After the proof path, before the first user starts

This is the build order after the proof path. The scope is §2: whatever §2 doesn't except is built before the first user starts, whether or not it is listed here ([20]).

- **Boundaries crossed after the proof path** ([14], [19]):
  - the Weather: the phone's location and an outside weather service. It is built first after the proof path, and plugs in without changing the Suggestion's interface. With it come a stale forecast flagged, and the day's place with its warmest and coolest feels-like ([20]);
  - the consent screen (the terms accepted once, a tap per optional purpose) and the 18+ statement, keeping the consent record ([D10]). The English privacy policy and terms it points to exist by then ([20]);
  - scheduled work and messages to a closed phone (the Morning reminder);
  - email;
  - the user overwriting an Item's data (correcting);
  - recording what the user wears (Choice and Unavailable);
  - deleting the account. This covers the deletion job across every store and service, tombstones replayed after a backup is restored (designed now and built later; until then a restore re-runs pending deletions by hand, DD-4), revoking the sign-in token, the confirmation email, and the drill. The drill must pass before the first user starts.
- **Learning outcomes added before the first user** ([19]): telemetry with alerts and no Closet contents, and Details and Match measured on their fixed sets in every release. The deletion drill is above.
- **Built later on the same skeleton** ([14], [19]):
  - turning a photo away with its reason. Keeping the last kind by choosing a Category comes with correcting ([20]);
  - the glance;
  - the cutout. Until then the original photo is shown. Switching a spoiled picture back to the original photo comes with it ([20]);
  - Swap;
  - the six days ahead;
  - keeping the set in view, and re-checking it when the forecast changes;
  - short days and their note;
  - picking an Occasion other than Daily;
  - the fallback city;
  - Items coming back after seven days;
  - marking Items Unavailable by hand;
  - filtering the Closet and deleting Items;
  - withdrawing consent;
  - Wear history;
  - the leak email;
  - the "Help improve the app" figures.

### 11.7 Documents the build requires

- A plan that fixes contracts only.
- A worklog.
- A tech-debt log, where the patch rule's records go.
- A one-page decision record for each significant technology choice.

Nothing else is required. The user will bring agent skills for these documents to the design phase and settle them with the design agent ([14]).

**Settled in the design phase** ([D20]): the plan is `PLAN.md`, a roadmap of milestones with their acceptance and estimates. The worklog is `docs/worklog.md`. The developer's focused hours per ticket stay on their computer, and each milestone's total goes into `PLAN.md` when it is accepted. The tech-debt log is `docs/tech-debt.md`, kept apart from the design-debt register. Decision records are in `docs/adr/`. The design phase added:
- `AGENTS.md`, the agents' instructions, linking `DESIGN.md`;
- `DESIGN.md`, an index, with one design document per module in `docs/design/`;
- a learning note per ticket, written through a `learning-note` skill;
- a runbook per operation, written in the step that builds it.

### 11.8 Unproven seams

Each seam lists the later need, the nearest thing Daily Outfits proves, and the room the shape must leave. The table does not include a first experiment for proving a seam, or a risk ranking ([14], [18]).

**Should I Buy**

| #   | Seam                                                                | Later need                                                                                                                                                        | Nearest thing Daily Outfits proves                                                                                            | Room the shape must leave                                                                                                               |
| --- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Finding several pieces in one image, with the user pointing one out | A selfie or screenshot shows several pieces; the user points out the Candidate ([11])                                                                             | Details from a photo of one Item; turning away a photo that shows several Items ([07])                                        | Reading an image can yield several pieces, and the user can be asked which one before anything more is worked out                       |
| 2   | Details from a worn photo or a screenshot                           | A Candidate gets its Details from a selfie, a rack photo or a screenshot ([06], [11])                                                                             | Details from the user's own photo of one Item, not worn ([07])                                                                | Working out Details accepts other kinds of photo and returns the same Details from the same lists                                       |
| 3   | Cutting the clothes out of a worn photo, with no person left        | The kept Candidate is a cutout of the clothes only ([10], [11])                                                                                                   | Tidying the background of an Item's photo, faithful to the Item ([06])                                                        | The cutout can remove a person as well as a background, and what is kept never contains the person                                      |
| 4   | Near-duplicates: likeness, not Match                                | Up to three Items the user would see as basically the same thing, closest first, naming the Details that differ ([11])                                            | The Details and kept photo of every Item that likeness is judged from ([06])                                                  | A likeness judgment separate from Match, from Category, Details and photo, that orders Items by closeness                               |
| 5   | Match with one Item locked in, counted by part                      | Lock in the Candidate; count Matching Items per part over the whole Closet, Unavailable Items and Accessories included; Weather and Occasion ignored ([05], [11]) | Match on whole Outfits for Suggestions ([05])                                                                                 | Match can be asked with one Item locked in, for something outside the Closet, without the day's checks                                  |
| 6   | Candidates: a second kind of thing kept with the account            | Candidates kept until the user deletes them, outside the Closet, covered by consent, deletion and export ([10], [11])                                             | Items kept with the account; the rules that make data ready for deletion (§11.2)                                              | Consent, deletion and export cover every kind of thing kept with an account, not only the Closet                                        |
| 7   | A photo deleted everywhere once its Details are worked out          | A Candidate's source photo, selfie included, is gone everywhere once its Details are worked out ([10], [11])                                                      | Deleting an Item deletes its photo and everything worked out from it ([07]); services that work out Details keep nothing (§7) | A photo can live only as long as one answer, then be deleted everywhere it went                                                         |
| 8   | A consent line added when a later Moment ships                      | Existing users tap Should I Buy's line before anything goes out for it ([10])                                                                                     | The sign-up consent screen with a tap per purpose, and withdrawing consent in the settings ([10])                             | Purposes can be added after sign-up. Data goes out for a purpose only once it is consented to, and the app goes on as before until then |
| 9   | Bought: a Candidate becomes an Item through a fresh photo           | Corrected Details carry over to the new Item, and the rest are worked out from the new photo ([07], [11])                                                         | Adding an Item from a photo, the glance, correcting ([07])                                                                    | An Item can start with some Details already corrected, which nothing worked out later overwrites                                        |
| 10  | Answering at once while the user waits                              | The count, Outfits and Near-duplicates come at once, and again after each correction or reopening ([11])                                                          | Daily Outfits can prepare Suggestions ahead; Suggestions appear within 3 seconds ([13])                                       | Every judgment can run while the user waits, not only ahead of time                                                                     |

**Before a second user**

| Seam | Later need | Nearest thing Daily Outfits proves | Room the shape must leave |
|---|---|---|---|
| Export | Everything, Candidates included, at any time, free, in a form that opens without the app ([10]) | Every piece of data can be found by account (§11.2) | Everything kept for an account can be gathered for that account |
| Deleting the account without the app | The account's owner starts deletion from outside the app, proving it is them ([10], [20]) | Deleting the account inside the app, with the drill (§11.6) | Deletion can be started from outside the app by the account's owner, and runs the same deletion as inside it |

**At launch**

| Seam | Later need | Nearest thing Daily Outfits proves | Room the shape must leave |
|---|---|---|---|
| A second language (Vietnamese) | Every text in Vietnamese; the app follows the phone's language; messages use the language last shown ([18]) | The English slice, with every text translatable and Details kept as values, not words | Adding a language means adding translations only |
| The app through the stores | The app installed from the App Store and Google Play, released automatically, with an undo on the phone; Sign in with Apple on the iPhone, with mail to Apple's relay addresses ([20]) | The backend's automated release with its 15-minute undo; the app installed by scanning a QR code; sign-in with Google | The app's release joins the same automated release. The iPhone takes a second provider without changing what an account is. Accounts opened with Google carry over to the store app unchanged |

The stores can't take a build back within minutes on their own (research [store-rules]). Whether 15 minutes holds for a release that needs a new store build is settled with this seam ([20]).

**Proven and reused** by Should I Buy ([14]):
- Match;
- three Outfits drawn at random, with three others on request (the Swap of Daily Outfits);
- Details from a photo of one Item;
- the glance;
- keeping each Item's own photo, which is what spares re-photographing.

## 12. Costs accepted

**Items and Outfits**
- A fixed part per Category is the most common layering complaint about other apps. It falls mainly on Sweater Vests, which can't be worn over a shirt ([01]).
- A wrong Occasion label hides an Item, or lets one through, until the user corrects it ([06]).
- Suede Shoes may be suggested on a rainy day ([06]).
- An Item deleted by mistake must be photographed again. The same Item added twice isn't caught ([07]).

**A day's Weather and Occasion** ([08])
- Forecasts get less reliable the further ahead the day is.
- An evening Date or Party is judged on daytime Weather.
- Feels-like can differ from the weather app the user knows.
- A user who works in an office changes the Occasion to Work each workday.
- Planning a trip ahead uses the Weather where the phone is now.

**Suggestions** ([09], [16])
- Swapping away a set loses the Suggestion the user liked, until they go back to it.
- A small Closet comes round quickly, and an Outfit shown but not worn yesterday can be shown again.
- Replacements carry no note. After an Occasion change, an Outfit whose Items carry both Occasions stays.
- The app knows only what the user chose or marked.
- An Item still unwashed can come back after seven days.
- Wear history, when consented to, is kept beyond what the MVP uses.
- Some mornings show one or two Suggestions, or none, and the user dresses without the app.
- The note doesn't say which check held Items back. When the cause is a missing Occasion or a wrong Detail, "add Items" is the wrong advice.

**Morning reminder** ([17])
- A plan for a day ahead that goes wrong is seen only on opening the app or on that day's morning.
- A forecast change after the reminder is seen only inside the app.
- A user who never turns the reminder on gets no nudge at all.
- A user who declined once is never asked again and must find the switch.

**Should I Buy** ([11])
- Details worked out from selfies and screenshots are more often wrong.
- A cutout of clothes the user tried on is kept with the account until deleted.
- A bought Candidate still needs one photo.

**Privacy** ([10])
- The Operator rule is a promise of conduct, not something the app makes impossible.
- Cheap AI services that keep or train on what they receive are ruled out.
- Sending data abroad brings a contract per service and a cross-border dossier, even with one user.
- The Operator can't trace one account's problem unless the user sends it.
- A selfie or an image of a Look can't be looked at again in the app.
- Every change of provider re-asks every user.
- If the law on automated processing is read strictly, a mode where the user enters every Detail by hand may be needed.

**Sign-in and release** ([20])
- An account opened with Apple on an iPhone can't be opened on Android.
- Before the App Store release, the iPhone offers Google only. An account opened with Apple before then may not carry over to the store app.
- A user who forgets which sign-in they used sees an empty Closet, with no hint.
- Before launch, the app reaches the phone as a web page: a tab left open runs the release it loaded until it reloads ([ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md)).
- Until launch, an outside service may keep a deleted account's data beyond 30 days, on the schedule it publishes (DD-4).
- The 18+ check rests on the user's own statement (DD-4).
- The English privacy policy and terms get no legal review before the first user starts.
- Before a second user, deleting the account without the app rests on the Operator's conduct.

**Language** ([18])
- Before launch, a tester who doesn't read English well could agree without understanding. The Operator's invitations are the only guard.
- There are fewer testers before launch.
- Vietnamese, the language of every later user in Vietnam, waits for the launch.
- The Vietnamese policy and terms need a careful check, not only a machine translation.

## 13. Later extensions (design intent)

The MVP doesn't build these, but the shape leaves room for them. None needs the Closet photographed again.

**Items and Outfits**
- Áo dài as a Category. An Item filed under the nearest Category can then be moved to it ([01]).
- More than one Top or piece of Outerwear per Outfit ([01]).
- Several Colors per Item ([06]).
- A rain rule, judged from Details the app already keeps: Material, Category, Length ([06]).

**Match**
- Ranking among good-enough Outfits ([05]).
- Match rules the user states once ("never black with brown") ([05]).
- "I run cold" ([05]).
- The user's own dress code for an Occasion ([05]).
- Suggestions that take the person into account (gender, style preference, color profile, body type, height and weight), as Acloset does. Each field is asked only when a feature uses it, with its own consent line ([10]).

**Building the Closet** ([07])
- One photo of many Items, split by the app. Acloset does up to 4.
- A review step, where new Items join the Closet only once the user confirms them. The app then tells the user when a batch is ready to look over ([17]).
- Retiring Items instead of deleting them.
- A tool to fix the background cutout.
- A warning when the same Item is added twice, reusing the likeness Should I Buy needs.

**A day's Weather and Occasion** ([08])
- The user's own hours, or an evening span for evening Occasions.
- Two Occasions in one day, with Items carrying both.
- A weekly routine set once ("weekdays: Work").
- Choosing the place for a day ahead, for a trip.
- Entering a day's lowest and highest temperature by hand.

**Suggestions and Choices** ([09], [17])
- Swapping one Suggestion, or pinning an Item and reshuffling.
- A calendar and stats (cost-per-wear, least worn) from the Wear history.
- A home-screen widget showing today's Suggestions.
- Choosing the days the Morning reminder comes, and sending it the evening before.

**Should I Buy** ([11])
- Checking or comparing several Candidates together, such as a Top and a Skirt bought as a set.

**Privacy and language** ([10], [18])
- Export, before a second user (§7).
- Users under 18, with a parent's consent for those under 16.
- Deleting inactive accounts.
- Other countries' laws.
- Sharing an Outfit, done by the user each time.
- Vietnamese at launch (§8), then more languages, each one added as translations only.
- Sign in with Apple on Android, and adding a second way to sign in to an account ([20]).

## 14. Obligations the design triggers (launch work)

This is legal and store work outside this hand-off. The design must make each item possible ([10], [18]).

- **The Operator's legal form.** No exemption was found for an individual. A small business loses its exemption by processing sensitive data such as location.
- **The terms and privacy policy:** legal review of the English versions written before the first user starts ([20]), linked in the app and in both store listings. Vietnamese versions that say exactly what the English ones say arrive at launch.
- **Outside services:** a contract with each one before it receives data. The cross-border impact dossier is filed within 60 days of the first transfer, even with one user, and updated when services change.
- **Store forms:** the App Store privacy details and the Google Play Data safety form.
- **Store access** ([20]): the Apple Developer Program (US$99 a year) and Google Play's registration (US$25 once, with identity verification). Beta App Review if TestFlight is used for external testing. For a new personal Google Play account, a closed test with at least 12 testers for 14 days before production.
- **Account deletion:** declaring the web page for deleting the account without the app (built before a second user, §11.8) in the Data safety form (Google), and ending the Apple sign-in when an account is deleted (Apple).
- **Proving consent:** the record of what each account agreed to, and when.

## 15. Out of scope

- **Judging an Outfit the user put together** ("phối vầy được không?"). The app only suggests ([map]).
- **An influencer page and affiliate links** ([map]).
- **Reading a Candidate from a product link** ([map]).
- **Building the Closet from product links, email or receipt import, or item catalogs** ([07]).
- **Logging what is in the wash.** Items becoming Unavailable after a Choice is in scope ([09]).
- **From `intent.md`:** virtual try-on, learning the user's taste, a partner rating Outfits, and judging whether clothes fit the body ([map]).
- **Copy a Look,** deferred (§6).
- **Legal paperwork for launch,** listed as obligations (§14).

## 16. Open facts and questions left to the design phase

**Open facts**
- Whether Apple's hidden email address keeps forwarding once the Apple sign-in is ended. An Apple staff reply (2020) says mail bounces once the user stops using Sign in with Apple with the app; nothing covers the developer ending it. The app shows the deletion date either way ([17], [research][store-rules]).
- Whether an individual developer account can make the first user a TestFlight internal tester, if TestFlight is needed before launch (research [store-rules]).
- The Length values beyond Knee. The reference screenshot cuts off there ([Item Details][details]).

**Left to the design phase by decision**
- What Match looks at, and whether established practice is captured as written rules or learned from stylist-made Outfits ([05]). The exact Match target is set once the approach is chosen ([13]).
- Which judgment (Match, Warmth, likeness) weighs which Detail ([06]).
- Which Detail applies to which Category ([Item Details][details]).
- How a Near-duplicate is judged ([11]).
- Where the app's code comes from when a phone opens it before the app is in the stores: a copy published online, or the developer's computer. The second means every morning needs that computer on and reachable. If the QR route can't carry what the first user needs (sign-in, the Morning reminder), the fallback is TestFlight internal testing ([20]). Settled on 2026-12-14: a copy published online, released with the backend ([ADR 0019](docs/adr/0019-a-responsive-web-app-in-react-and-vite.md)).

## 17. Evidence

- **Reference lists and the user's drafts,** in [`docs/reference/`](docs/reference/):
  - [Supported Categories][categories] and [Item Details][details], transcribed from the reference app's screens;
  - [Acloset: when no outfit can be made](docs/reference/acloset-empty-state.md), the empty state behind ([16]);
  - [The user's draft outfit rules](docs/reference/outfit-rules-draft.md), translated where the first Match kept them.
- **Kept with the design phase's history, outside this repository:** the reference-app screenshots (Acloset's `category/`, `item-details/`, `notification/` ([17]) and `research/`), the user's notes in `AI/` (behind [ADR 0001](docs/adr/0001-hosted-model-and-rules-for-judgments.md)), the tickets, and this research (facts only, no decisions):
  - Outfit compatibility heuristics: which styling rules are agreed and which are taste; how published systems define "goes together" and score it.
  - Prior art, closet apps: seven apps' capture, tagging, Suggestions and reviews.
  - Personal-data rules for clothing photos and selfies: Vietnamese law and store rules. Not legal advice.
  - Outfit composition by Category: Outfit structure, layering and parts.
  - The app's language for its first user: Acloset's languages, the language rules in Vietnamese law, platform language settings. Not legal advice.
  - Store rules for the first user ([store-rules]): TestFlight and Google Play testing tracks, store fees, Sign in with Apple on Android, Apple's relay email, undoing a release, building for iOS without a Mac.

**Cited sources.** The codes in brackets name these, all kept with the design phase's history:

- [map] Closet app (wayfinder map)
- [store-rules] Store rules for the first user
- [01] What is an Outfit?
- [05] What makes an Outfit fit?
- [06] What must the app know about each Item?
- [07] Building and keeping the Closet
- [08] Today's context: weather and Occasion
- [09] Daily Suggestion lifecycle
- [10] The privacy promise
- [11] Should I Buy
- [12] Copy a Look
- [13] What does success look like for the MVP?
- [14] What the Daily Outfits proof path proves
- [16] When a day has too few Suggestions
- [17] Does the app reach out on its own?
- [18] The app's language for its first user
- [19] What exactly does the MVP build?
- [20] What must be built before the first user starts?
- [D10] Identity and accounts (design map)
- [D11] Data ownership, isolation and readiness for deletion (design map)
- [D12] Judgments: interfaces, first versions and measurement (design map)
- [D13] The Suggestion engine (design map)
- [D15] Platform and delivery (design map)
- [D18] The local slice (design map)
- [D20] How agents and documents work during the build (design map)
- [D21] Milestones and estimates (design map)

[categories]: docs/reference/categories.md "Supported Categories"
[details]: docs/reference/item-details.md "Item Details"
