---
status: superseded by 0019 (2026-12-14)
date: 2026-12-09
supersedes: 0002
---

# The app ships as native Expo builds: an APK on Android first, TestFlight on the iPhone later

> **Superseded on 2026-12-14 by [ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md):** the app is a responsive web app in React and Vite, opened from a link. There are no native builds. Nothing below constrains the design any more.

The app is written once in Expo (React Native with TypeScript) and ships only as native builds. There is no web build and no PWA. The developer tests first on their own Android phone, with an APK installed by hand. The iPhone comes later, through TestFlight. This replaces [ADR 0002](0002-expo-shipped-as-a-pwa-before-launch.md) (the user, 2026-12-09).

## Why

- **The PWA's limits created rules that weren't worth their cost.** Each was a workaround for Safari, not a property of the product:
  - one registrable domain and possibly one origin, to keep a session cookie first-party and clear of WebKit's 7-day cap;
  - Google's redirect returning into an installed web app, which only secondary sources support, and a callback that must survive being called twice;
  - a hand-written service worker and web push (VAPID), working only from the Home Screen;
  - uploads only while the app is open;
  - batch capture with the camera deferred (DD-2).
- **Native builds remove all of them,** and they are where the app goes at launch anyway (HANDOFF §11.8).
- **The developer already builds with Expo and React Native,** so native builds use skills they have, and launch has nothing left to switch.

## Considered options

- **Keep the PWA (ADR 0002).** It saves the US$99 Apple fee before the first user and gives the app a web-style undo in minutes. In exchange, every rule above stays.
- **Ad hoc iPhone builds** (the route in Getting the app onto phones): the iPhone's UDID is registered and Developer Mode turned on. The user chose TestFlight instead.

## Consequences

- **Android first:**
  - An APK, with no Google Play account. A QR code can link to the download, so HANDOFF's "scan a QR code" still holds on Android.
  - Expo Go can't carry the app, because it has no native Google sign-in and no remote push. Development and release builds are needed from the first slice.
  - Google's developer verification is due to reach sideloaded apps in 2027 (research 01).
- **The iPhone through TestFlight:**
  - **Cost:** the Apple Developer Program, US$99 a year, is needed when the iPhone step starts. It is a fixed store cost outside the US$20 cap (HANDOFF §9).
  - **Builds:** EAS builds iOS in the cloud, so no Mac is needed. A build expires 90 days after upload, so the first user needs a fresh upload at least that often.
  - **HANDOFF's "scan a QR code, no app store" (§2, §11.5) no longer holds for the iPhone.** The first user installs through a TestFlight invitation.
- **Open TestFlight facts,** checked at the iPhone step (store rules research):
  - Internal testing has no review. Whether an individual developer account can make the first user an internal tester is unclear in Apple's wording.
  - External testing needs Beta App Review. Apple doesn't say whether that review enforces guideline 4.8 (another login option beside Google, such as Sign in with Apple) or 5.1.1(v) (deleting the account in the app). The app already plans in-app deletion.
- **Sign-in is native.** No browser cookie, redirect into an installed web app or shared domain is needed. How the app proves the Google sign-in is decided in Identity and accounts.
- **Push is native: FCM on Android and APNs on the iPhone,** either directly or through the Expo push service. The deletion problem in research 01 comes back and is decided in Consent and outside services:
  - the Expo push service keeps per-device tokens and documents no way to delete them;
  - Firebase backups take up to 180 days to clear.
- **The app's release and undo** are decided in Platform and delivery:
  - EAS Update ships JavaScript changes, and its rollback lands after one or two cold starts unless the app reloads itself;
  - a native change needs a new APK or a new TestFlight build;
  - HANDOFF's 15-minute undo applies to the backend.
- **Batch capture with the camera returns** as HANDOFF §3.4 describes: an Expo camera screen takes photo after photo, then adds the batch. DD-2 is repaid.
- **No longer needed:**
  - the service worker, web push and the install guide;
  - a web export in CI;
  - one registrable domain for the session cookie;
  - HTTPS for a secure context on the phone.

  Email may still want a domain of its own; that is decided in Platform and delivery.
- **No longer relevant:** the first user's iOS version (above 18.4) mattered only for web features. TestFlight needs iOS 16 or later.
