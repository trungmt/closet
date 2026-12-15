# Outfit planning

An app that helps a person decide what to wear using only the clothes they already own. It exists because people can't keep their whole Closet in their head, so they keep wearing the same few Outfits.

## Language

### The Closet

**Closet**:
The collection of all Items one user has added to the app. It means the collection, not the physical cupboard.
_Avoid_: Wardrobe, inventory

**Item**:
One thing from a supported Category that the user owns and has added to their Closet to be styled. Underwear, socks, sleepwear, homewear, swimwear and face masks are never Items.
_Avoid_: garment, piece, clothing

**Category**:
The kind of an Item, from a fixed list the app keeps, such as T-shirts, Jeans or Cardigans. Each Item has exactly one.
_Avoid_: type, tag, kind

**Detail**:
One fact about an Item, such as its Color, Material or Fit, chosen from a fixed list the app keeps. The app works an Item's Details out from its photo, and the user can correct them. Category is one of them.
_Avoid_: tag, attribute, field, property

**Fit**:
The Detail that says how an Item is cut, from Slim to Oversized. It never means whether an Item fits the user's body, which the app does not judge.
_Avoid_: cut, silhouette

**Warmth**:
How warm an Item keeps its wearer. The app judges it from the Item's Details; it is not a Detail, and the user steers it only by correcting Details.

**Shoes**:
An Item worn on the feet, such as Sneakers, Sandals or Heels. An Outfit has at most one pair and never needs one.
_Avoid_: footwear

**Accessory**:
An Item from the Bags or Headwear Categories, carried or worn with an Outfit. An Outfit never needs one to be complete.
_Avoid_: extra, add-on

**Outfit**:
A complete set of Items from one Closet, meant to be worn together. Complete means it covers the body with a Top and a Bottom, or with a One-piece; anything less is not an Outfit.
_Avoid_: combo, set, look

**Top**:
An Item worn on the upper body, under any Outerwear, such as a T-shirt or a Blouse.

**Bottom**:
An Item worn on the lower body, such as Jeans or a Midi Skirt.
_Avoid_: pants (as a general word)

**One-piece**:
An Item that covers the body on its own, such as a Day Dress or a Jumpsuit.
_Avoid_: dress (as a general word)

**Outerwear**:
An Item worn over the Top or One-piece, such as a Blazer, Cardigan or Coat. It is its own part of an Outfit, never a second Top.
_Avoid_: layer, jacket (as a general word)

**Match**:
Items Match when they go together in one Outfit. It is judged on the Items alone, whatever the day's weather or Occasion. Matching is not the same as one Item being like another.
_Avoid_: harmony, compatibility, goes with, fit (Fit is a Detail of one Item)

### Moments

**Moment**:
One of the three situations where not remembering the Closet hurts: Daily Outfits, Should I Buy, Copy a Look.

**Daily Outfits**:
The Moment of deciding what to wear today.

**Should I Buy**:
The Moment of deciding whether to buy a Candidate.

**Copy a Look**:
The Moment of recreating a Look from the user's own Closet.

### Daily Outfits

**Suggestion**:
An Outfit the app proposes for one day: today or one of the next six. Its Items Match, and it suits that day's Weather and Occasion.
_Avoid_: recommendation

**Swap**:
Asking for three other Suggestions for the same day, in place of the three in view. The three it replaces are gone: there is no going back to them. Swaps never run out: once every Outfit that could be a Suggestion that day has been shown, they come round again. A day whose Suggestions are all in view has no Swap.
_Avoid_: shuffle, refresh, next

**Choice**:
The one Outfit the user has chosen from a day's Suggestions to wear that day. At most one per day. It is all the app knows of what the user wears.
_Avoid_: pick, plan, worn outfit

**Wear history**:
Every Choice the user has made, kept as a record that belongs to the user. It is kept only if the user agrees; otherwise a Choice is kept only until its Items stop being Unavailable.
_Avoid_: wear log, calendar, worn list

**Unavailable**:
Said of an Item the user can't wear for now, such as one in the wash or lent out. Daily Outfits leaves it out of Suggestions until it comes back, when the user says so or after seven days. The Top and Bottom, or the One-piece, of a Choice become Unavailable from the day after its day, and the user can mark any Item Unavailable. It stays in the Closet, and Should I Buy and Copy a Look still count it.
_Avoid_: dirty, in the wash, laundry, archived

**Weather**:
How warm a day feels where the user is, across its daytime hours: its warmest and its coolest. Temperature only; rain counts only as far as it makes the day feel cooler.
_Avoid_: forecast, climate, season

**Occasion**:
What a day is for, such as Work, Date or Sport, from one list the app keeps. Each day has exactly one. Each Item carries the Occasions it suits as a Detail, and only Items carrying the day's Occasion are suggested that day.
_Avoid_: activity, event, context

**Morning reminder**:
The one message the app sends while closed on a day's morning, about that day only: its Choice, whether that Choice still suits the day's Weather, or its Suggestions. The user turns it on and chooses the time. It never shows anything from the Closet.
_Avoid_: alert, push

### Should I Buy

**Candidate**:
Something the user is thinking of buying, which is not in their Closet. It comes from one photo, and the app keeps only the Candidate cut out of that photo, until the user deletes it.
_Avoid_: product, new item, wishlist item

**Near-duplicate**:
An Item in the Closet that the user would see, at a glance, as basically the same thing as a Candidate: it plays the same part and looks alike. It is a judgment the app makes, not a rule on Details.
_Avoid_: duplicate, look-alike, similar item, twin

### Copy a Look

**Look**:
An outfit in an outside image, worn by someone else, made of clothes the user may not own.
_Avoid_: inspiration, outfit

### Privacy

**Account**:
What a user signs in to, with Google or with Apple. Everything the app keeps for a user belongs to one account. Each account is reached through exactly one sign-in: signing in with the other provider opens a different account.
_Avoid_: profile, login

**Operator**:
The people who run the app. The Operator never opens a user's Closet.
_Avoid_: admin, developer, we
