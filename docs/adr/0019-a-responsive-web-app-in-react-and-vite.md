---
status: accepted
date: 2026-12-14
supersedes: 0004, 0017
---

# The app is a responsive web app in React and Vite, opened from a link in the phone's browser

The app is one single-page web app written in React, TypeScript and Vite. It is laid out for a phone first, and it runs in the phone's browser on Android and on the iPhone alike. It is opened from a link: nothing is installed, and no app store or build service is used before launch. This replaces the native Expo builds of [ADR 0004](0004-native-expo-builds-android-first.md) and their delivery through EAS in [ADR 0017](0017-app-delivered-through-eas-before-the-stores.md).

Decided by the user on 2026-12-14, after their mentor reviewed the plan.

## Why

- **The MVP sooner.** Expo is a whole ecosystem to learn: native builds, EAS, config plugins and their own release path. The developer last used Expo about five years ago. A web app in React and Vite is the shortest route to the first user.
- **One build for both phones, with no build service.** A release is a set of static files. It reaches every phone on the next page load, with no APK, no TestFlight build and no EAS plan limits.
- **Old app code nearly disappears.** A native app keeps running whatever bundle it has, for weeks. A web page runs the newest release once it reloads. Only a tab left open runs older code.
- **Cheaper tests.** A browser test with a phone-sized viewport replaces an Android emulator on a KVM runner.
- **The iPhone needs no Apple Developer Program before launch** (US$99 a year), because nothing is signed or installed.

## Considered options

- **Native Expo builds** ([ADR 0004](0004-native-expo-builds-android-first.md)). Kept from them: a camera screen of our own, a path to background uploads, and push on the iPhone without adding the app to the Home Screen. Given up for the reasons above.
- **Expo for web** (react-native-web): one codebase for a later native app. But it still carries React Native's layer and tooling, which is the cost the switch avoids.
- **A progressive web app now** (installed to the Home Screen, with a service worker): needed only for push on the iPhone, which the Morning reminder uses much later. [ADR 0002](0002-expo-shipped-as-a-pwa-before-launch.md) and Can a PWA carry the app on the first user's iPhone? hold what was learned about it.

## The direction

- **One repository:** the web app, the backend and the generated API client together, so an API change and its client land in one pull request ([ADR 0007](0007-rest-and-openapi-checked-against-every-supported-app.md)).
- **One origin.** The web app and the API are served from the same origin, the API under `/api`. There is no CORS, and the session cookie is first-party.
  - Locally, Vite's dev server sends `/api` to the backend.
  - In prod, how the static files are served is decided when step 2 is planned again.
- **Sign-in.** The browser gets Google's ID token from Google's sign-in button and sends it once to Identity. Better Auth checks it, as in [ADR 0005](0005-sign-in-with-better-auth-and-native-id-tokens.md).
  - The session is an httpOnly, Secure cookie. JavaScript in the page can never read it.
  - Better Auth's check of the request's origin stays on.
- **Photos.**
  - The user picks photos with the browser's file input, several at once from the gallery. On a phone the same input opens the system camera, one photo each time. This is the cheaper batch-capture option the user kept in Milestones and estimates.
  - The browser makes the 2048 px copy and the thumbnail of about 512 px by drawing the photo on a canvas and encoding it again. This drops all metadata, GPS included. Closet still rejects a photo that carries GPS when the upload completes.
- **The upload queue** is kept in IndexedDB. It uploads while the page is open and resumes where it stopped when the page is opened again. This is design debt DD-10, unchanged in substance: a web page has no background upload that works in every browser. The screen stays awake while a batch uploads, through the Screen Wake Lock API where the browser offers it.
- **On the phone during the local slice,** the phone's browser opens the Vite dev server over the same Wi-Fi.

## Consequences

- **Superseded:** [ADR 0004](0004-native-expo-builds-android-first.md) and [ADR 0017](0017-app-delivered-through-eas-before-the-stores.md) in full: native builds, EAS Build and Update, the APK, TestFlight, the fingerprint runtime version and `ship-app`.
- **Amended:**
  - [ADR 0005](0005-sign-in-with-better-auth-and-native-id-tokens.md): no native sign-in. The Android OAuth client and the debug key's SHA-1 are no longer needed. The development Google Cloud project keeps one Web client.
  - [ADR 0007](0007-rest-and-openapi-checked-against-every-supported-app.md): only tabs left open run an older bundle. The app answers "update required" by reloading. The per-bundle check is reshaped when milestone 13 is planned again.
  - [ADR 0013](0013-data-kept-ready-for-deletion.md), added on 2026-12-15 while the upload's edge cases were checked: "the phone" in its table of copies is now the browser's storage for Closet, the upload queue in IndexedDB included. It is still wiped when the session ends or is refused (The local slice, entry 15).
  - [ADR 0018](0018-local-slice-on-seaweedfs-elasticmq-a-dev-poller-and-a-local-debug-build.md), already superseded by [ADR 0021](0021-local-environment-on-localstack.md): no local debug build, no Metro, no Android toolchain, and no Android 17 "local network" permission.
- **HANDOFF amended:**
  - the app is opened from a link, not installed by scanning a QR code (§2, §9, §11.5);
  - the iPhone is checked in Safari from the step right after Weather, not through TestFlight;
  - the app is released and undone with the backend. "Before launch, the phone has no automated release" no longer holds.
- **The GPS test** (milestone 14) runs in a browser with Playwright, emulating a phone, instead of Maestro on an Android emulator.
- **Open at implementation:**
  1. **An HTTPS origin for the phone during the local slice** (milestone 2). Google accepts an http origin only for `localhost`, and the Wake Lock API needs a secure page. Recommended: a tunnel with a fixed hostname, such as Cloudflare Tunnel, since the domain's DNS is on Cloudflare ([ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)). Left because it is dev tooling, with no product code or data.
  2. **Google's button or Better Auth's redirect flow** (milestone 2). Recommended: the button and its ID token, which keeps ADR 0005's contract and needs no callback route. Left because either keeps the same session and Account.
  3. **What the browser hands over for an iPhone photo, HEIC or JPEG** (milestone 4). Recommended: decode whatever arrives through the canvas, and turn away what the browser can't draw, with its reason. Left because it is checked on the device during the build.
- **Revisit when** any one of these holds:
  - the first user's setup yardstick (15 minutes, HANDOFF §9) is missed because uploads stopped while the screen was locked (DD-10);
  - the Morning reminder is built: push on the iPhone needs the app added to the Home Screen (iOS 16.4 or later);
  - the store release at launch (HANDOFF §11.8), when a native app may come back.
