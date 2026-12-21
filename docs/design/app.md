# The web app

The single-page app the first user opens from a link in their phone's browser: React, TypeScript and Vite, laid out for a phone first ([ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md)). First built in milestone 1. This document holds what the ADRs leave out.

## Responsibility

- The screens of the local slice, below.
- Photos: picking them, re-encoding them in the browser, and uploading them through a queue that survives a closed page.
- Sign-in: Google's button gives an ID token, and the page sends it to Identity once (ADR 0019, [ADR 0005](../adr/0005-sign-in-with-better-auth-and-native-id-tokens.md); milestone 2).
- Calling the API through the generated client, and handling "update required".

## What it keeps

- **The browser's storage for Closet:** the upload queue in IndexedDB, and nothing else on the slice (caching is an open entry below).
- **Wiped** when the session ends or is refused, the upload queue included ([ADR 0013](../adr/0013-data-kept-ready-for-deletion.md), as amended by ADR 0019).
- **Never the session.** It is an httpOnly, Secure, first-party cookie that the page's JavaScript can never read (ADR 0019).

## Promises and invariants

- **One origin.** The API sits under `/api` on the web app's origin, so there is no CORS. Locally, Vite's dev server sends `/api` to the backend (ADR 0019). Vite's own CORS for localhost origins is off too (#4).
- **Every photo is re-encoded** through a canvas to about 2048 px, with a thumbnail of about 512 px, which drops all metadata, GPS included. Closet still refuses a photo that carries GPS (ADR 0019).
- **The upload queue** (design debt DD-10):
  - kept in IndexedDB, run while the page is open, and resumed where it stopped when the page is opened again;
  - every step is idempotent;
  - the screen stays awake during a batch, through the Screen Wake Lock API where the browser offers it;
  - the hourly sweep completes what the page never does.
- **The queue's logic imports no browser API.** Its store, file reading and page state are injected. The store has two adapters: IndexedDB in the browser, and a store in Node for the tests ([`testing.md`](testing.md), point 4).
- **The API, as the app sees it:** REST with OpenAPI generated from the code and committed, and a generated client. Every request carries `X-App-Contract-Revision`, and the app answers "update required" by reloading ([ADR 0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md), as amended by ADR 0019).
  - Only a tab left open runs an older bundle. The per-bundle check is reshaped when step 2 is planned again.
  - No `app-rev` tag exists yet, so oasdiff has nothing to compare until step 2. The slice checks drift between the code and the committed spec.
- **Better Auth** is imported only by the app's one sign-in module. An architecture test fails otherwise (ADR 0005).
- **Every text is translatable,** and formats come from the phone. The app reports its language each time it opens, always English in the MVP (HANDOFF §11.2; `identity.md`'s section of [`carried-over.md`](carried-over.md), point 7).
  - Milestone 1's liveness page shows only the request and the backend's reply, with no sentence of its own, so it holds nothing to translate. The translation library is chosen with the first product screen, milestone 2's sign-in (the user, 2026-12-19).

## What it must not know

- The session's value: the cookie is out of the page's reach.
- Any account but the signed-in one. The wipe at sign-out keeps one account's queue from reaching another (an open entry below adds a guard).

## Screens and flow

The local slice's screens, with no visual design:

1. Sign in with Google. The first sign-in creates the Account.
2. Today:
   - "7 of 10" and the missing part, with Add photos;
   - from 10 Items, three Suggestions for today, Occasion Daily, flagged as missing the Weather;
   - the same note when 10 Items make no Outfit.
3. Closet: thumbnails, each with its state (uploading, from the page's queue; being read; couldn't work out Details; or its Category).
4. Item, read-only: the original photo and its Details.
5. Sign out, which wipes the browser's storage for Closet, the upload queue included.
6. "Update required".

Everything else comes after the local slice (HANDOFF §11.5–§11.6).

**Photos are picked** through the browser's file input, which opens the system photo picker, many at once. On a phone the same input opens the system camera, one photo each time (ADR 0019).

**Camera batch capture** is a build item before the first user, after step 2, with two options: a camera screen that takes photo after photo, or the system camera opened once per photo.

## Choices

| Choice | Why | Where |
| --- | --- | --- |
| The upload queue's store is IndexedDB | A web page has no background upload that works in every browser; IndexedDB keeps the queue across a closed page | ADR 0019, DD-10 |
| React Router (declarative mode) and TanStack Query | Six screens need little routing; TanStack Query covers caching, retries and invalidation | below |

## Tests

| Check | What it proves | Red without | What it doesn't prove |
| --- | --- | --- | --- |
| The app (row 18 of the slice's checks) | typecheck and lint; the browser's storage for Closet is wiped at sign-out and when the session is refused; "update required" reloads the page; the upload queue's own tests (resumed from its store, a 412 counted as done) | the wipe, the gate, the queue's states | the screens (the manual journey); the GPS test in a browser with Playwright (step 2) |

The flow test drives the upload queue in Node, interrupted once and resumed from its store ([`testing.md`](testing.md), point 4). There are no screen tests on the slice ([`testing.md`](testing.md), "Not on the slice").

## ADRs

[0005](../adr/0005-sign-in-with-better-auth-and-native-id-tokens.md), [0007](../adr/0007-rest-and-openapi-checked-against-every-supported-app.md), [0013](../adr/0013-data-kept-ready-for-deletion.md), [0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md); design debt DD-10.

## Open at implementation

### The app's libraries for routing and server state (milestone 1)

**Answered with the user, 2026-12-17,** on the agent's recommendation:

- **Server state: TanStack Query.** It brings caching, retries, invalidation after a change, and loading and error states. Signing out clears its cache, which fits the caching entry below. SWR is lighter on mutations; RTK Query brings Redux, which nothing else needs.
- **Routing: React Router, in its declarative mode.** Six screens need little routing, so TanStack Router's fully typed routes and search params don't yet pay for its extra concepts. React Router's framework mode (server rendering) doesn't apply to a single-page app.
- Swapping the router later touches only the screens. The design phase had started from Expo Router, TanStack Query and `expo-sqlite`; ADR 0019 made the app React and Vite, with the queue in IndexedDB.

### What the browser hands over for an iPhone photo, HEIC or JPEG (milestone 4)

[ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md), Open at implementation, entry 3.

### Caching in the browser (milestone 4)

- Recommended: no stored copy of the Closet or the day's set. An in-memory query cache, and pictures cached by photo id, all wiped at sign-out or when the session is refused.
- Left because adding a stored cache later is additive.

### Signing out with uploads pending, and tying each queue entry to its account (milestone 4)

- Recommended: warn before signing out while the queue holds photos.
- Left because it is UI detail.
- **Settled in part, 2026-12-14:** ADR 0019 keeps the screen awake with the Screen Wake Lock API, where the browser offers it.
- **2026-12-15, the queue and the account,** found while the upload was explained to the user, who asked for it to be recorded:
  - A session that ends mid-batch drops the photos still waiting, since the wipe clears the queue. The person picks them again, and the sweep completes any Item whose files had already landed.
  - The wipe also keeps one account's queue from reaching another, as long as it runs before anyone else signs in on that browser. Nothing else ties a queue entry to its account, and the uniqueness rule is (account, uploadId). A wipe that runs late or fails would upload one person's photos into the next person's Closet, as new Items.
  - Recommended, as a guard beside the wipe: each queue entry records the account that made it, and the page uploads only the signed-in account's entries.
