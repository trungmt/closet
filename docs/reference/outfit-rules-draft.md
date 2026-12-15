# The user's draft outfit rules

The user wrote a draft of outfit rules and scoring, in Vietnamese, before the design phase ("Sinh phối đồ: luật và cách tính điểm"). The design phase narrowed it to the first Match, which keeps two of its veto rules and its way of versioning and testing, and leaves out every score. This file translates the kept parts; the draft itself stays with the design phase's history, outside this repository.

**What the design decided** is in `docs/design/outfit-rules.md` once milestone 7 writes it, and until then in `docs/design/carried-over.md`, `outfit-rules.md`, "The first Match". Where this draft and the design differ, the design wins. The two main differences:
- **Colour comes from the Color Detail, not from measured colour.** The draft works on each Item's colour in Lab (chroma and hue angle). The app keeps one Color value per Item ([Item Details](item-details.md)), so the first Match uses a fixed table per Color value, with the clashing pairs reviewed by hand. Denim counts as neutral, and Colorful is never loud.
- **Style compares the app's Style values.** The draft's matrix uses five styles of its own (office, casual, street, sport, elegant). The first Match keeps only its clearest case: an Item with only formal Styles beside one with only sporty Styles. Pattern, Material and Fit aren't looked at.

**What the design left out of the draft:** the filters for laundry, recently worn, season, rain and purpose; the rules on bold patterns (§3.3) and total warmth (§3.4, replaced by Warmth through feels-like, built with Weather after step 2); every score (colour harmony, style, purpose, recency, preference) and the total; top-K per slot; the diverse pick of 10–15; and the reasons shown to the user.

## How an Outfit is built (draft §2)

| Slot | Category group | Required |
|---|---|---|
| Top | top | Yes, unless a dress is used |
| Bottom | bottom | Yes, unless a dress is used |
| One-piece | dress | Replaces top + bottom |
| Shoes | shoes | Yes |
| Outerwear | outer | Depends on the weather (required when cold, draft §3.4) |
| Accessory | bag | No |

A valid outfit is **(top + bottom) or dress**, + **shoes**, ± **outer**, ± **bag**. HANDOFF §3 holds the app's own parts.

## Rule: two loud, clashing colours next to each other (draft §3.2)

"Next to each other" means pairs that touch on the body: **top–bottom**, **outer–top**, **bottom–shoes**.

An Item is **loud** when `chroma > 40` and it is not neutral. Two colours **clash** when their hue angles differ within the hard-to-match range:

```
Δh = min(|h1 − h2|, 360 − |h1 − h2|)
clash = 60° ≤ Δh ≤ 150°
```

**Rule:** an outfit is ruled out if any adjacent pair is **loud on both sides** and **clashes**. Complementary colours (Δh ≈ 180°) are not ruled out here; the draft left them to a score.

```go
func violatesLoudClash(o Outfit) bool {
    for _, p := range o.AdjacentPairs() { // top-bottom, outer-top, bottom-shoes
        if isLoud(p.A) && isLoud(p.B) {
            dh := hueDelta(p.A.Hue, p.B.Hue)
            if dh >= 60 && dh <= 150 { return true }
        }
    }
    return false
}
func isLoud(i Item) bool { return !i.IsNeutral && i.Chroma > 40 }
```

## Rule: styles too far apart (draft §3.5)

Uses the style compatibility matrix below. For each pair of Items in the outfit, take the **highest** compatibility between any of their styles.

**Rule:** an outfit is ruled out if **any pair** has compatibility `< 0.3`. For example, an `office` shirt with `sport` shorts scores 0, so it is ruled out.

The matrix (draft §5.3, symmetric):

|  | office | casual | street | sport | elegant |
|---|---|---|---|---|---|
| **office** | 1 | 0.6 | 0.3 | 0 | 0.9 |
| **casual** | 0.6 | 1 | 0.8 | 0.5 | 0.5 |
| **street** | 0.3 | 0.8 | 1 | 0.6 | 0.2 |
| **sport** | 0 | 0.5 | 0.6 | 1 | 0 |
| **elegant** | 0.9 | 0.5 | 0.2 | 0 | 1 |

```
bestStyleCompat(A, B) = max over (sa ∈ A.style, sb ∈ B.style) of M[sa][sb]
```

```go
func violatesStyle(o Outfit) bool {
    items := o.Items()
    for i := range items {
        for j := i + 1; j < len(items); j++ {
            if bestStyleCompat(items[i], items[j]) < 0.3 { return true }
        }
    }
    return false
}
```

## Versions, tests and tuning (draft §11)

- **A versioned configuration:** every threshold, lookup table, matrix and weight lives in one file (for example `rules/v3.yaml`). `rules_version` is part of the cache key, so changing the rules expires the cache. *(The design keeps the versioned rule set and records its version on every result. It caches no Suggestions: they are worked out on every read.)*
- **A unit test for each rule:**
  - a loud red top with loud green trousers → ruled out (§3.2);
  - a floral top with large-check trousers → ruled out (§3.3, not kept);
  - 12 °C with no jacket → ruled out (§3.4, comes with Weather);
  - an office shirt with sport shorts → ruled out (§3.5);
  - a white top with any colour → `pairColorScore = 1.0` (a score, not kept).
- **Golden tests:** a fixed sample closet, a day and its weather → the expected list of outfits. When a rule change changes the result, check that the change was intended.
- **Measured on real use** *(after step 2, with the Measurement block)*: the share of shown outfits chosen, the share skipped, the number of refreshes before a choice, compared by `rules_version`.
- **Tuning:** weights and thresholds change when a part shows a clear link with skips.
