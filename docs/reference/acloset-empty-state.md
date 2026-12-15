# Acloset: when no outfit can be made

Two screenshots from the reference app, Acloset, taken by the user on 2026-12-07 while the product design asked what a day with too few Suggestions shows (HANDOFF §4, cited there as [16]). The Closet held one Bottom, beige joggers, and the Occasion was Church. The screenshots stay with the design phase's history, outside this repository; this file transcribes them.

## 1. Outfit Inspiration, not enough bottoms

- Top bar: a back arrow, and a "Styling settings" button.
- Title: **Outfit Inspiration**.
- **Occasion**, with a reset icon, and a row of chips that scrolls sideways: "…rcise" (cut off), **Church** (selected), Gathering, Dining Out, "Int…" (cut off).
- The empty state, under the Occasion chips:
  - a grey exclamation icon;
  - **Not enough bottoms**;
  - "Add more bottoms suitable for today's weather";
  - a **Check items** button.
- **Style**, with a reset icon, and a row of chips: **Casual** (selected), Classic, Street, Modern, "Mi…" (cut off).
- Below the Style chips, outfit cards still show: a grey tank top above blue jeans, and a second card cut off at the right edge.

## 2. The AI chat, no outfit found

- Top bar: a back arrow and a settings icon.
- The user's message: "Church outfit for Worship."
- Acloset's answer: "We couldn't find an outfit that fits the current conditions and weather. You can also add more clothes to Acloset, or check that the season tags on the items you already own are set correctly."
- The input field, with a plus button and the placeholder "Make it more formal?".

## What the product design took from them

- **Only the first screenshot is evidence.** The user ruled the AI chat out, because an AI stylist doesn't suit this stage of the app.
- **Acloset gives way on nothing:** it shows no Outfit rather than relax a check. The app does the same: Match, Weather, Occasion and Unavailable all hold (HANDOFF §4).
- **The note names the part that is short** ("Not enough bottoms"), and when no part is short, says the Items left don't make more Outfits for the day.
- **The fixes are fewer than a full diagnosis** (the user, 2026-12-07): add Items, and mark Items back, which leads to the Unavailable list and is offered only when that list holds something. The app doesn't work out which check held Items back, and doesn't propose changing the Occasion or correcting Details.
- **The local slice** builds the first part of this: Today shows "7 of 10" with the missing part, and the same note when 10 Items make no Outfit (`app.md`, "Screens and flow", in `docs/design/carried-over.md` until milestone 1 moves it).
