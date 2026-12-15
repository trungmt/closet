---
status: superseded by 0019 (2026-12-14)
date: 2026-12-10
---

# Before the stores, the app reaches phones through EAS: cloud builds on the Free plan, updates shipped once the backend is healthy, and TestFlight internal testing for the iPhone

> **Superseded on 2026-12-14 by [ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md):** the app is a web app, so there is no EAS, APK or TestFlight. A release is static files, released and undone with the backend. Nothing below constrains the design any more.

The app ([ADR 0004](0004-native-expo-builds-android-first.md)) is built in EAS's cloud on the Free plan. JavaScript changes reach phones as EAS Updates on one channel, published automatically after the backend release they belong to is healthy in prod. A change to native code gets a new build instead. Android gets an APK through EAS internal distribution; the iPhone gets TestFlight internal testing. Each app release tags its commit with its contract revision. Decided in Platform and delivery (the user, 2026-12-10).

## Why

- **No Mac, no monthly fee:**
  - EAS builds iOS in the cloud and manages its certificates and profiles.
  - The Free plan gives 15 Android and 15 iOS builds a month and updates for up to 1,000 monthly users, with no overage.
  - Native builds are rare: only when native code changes, and to renew TestFlight builds.
- **No manual step:** the app follows the backend through the same pipeline, so the developer never publishes by hand.
- **The `fingerprint` runtime version** changes whenever native code may have changed. An update is therefore never sent to a build that can't run it.

## Considered options

- **Local builds on GitHub's runners** (`eas build --local`): iOS needs macOS minutes, at US$0.062 a minute against US$12 of included usage, and the certificates have to be managed by hand.
- **EAS Workflows:** Expo documents a build-or-update pattern there. But the Free plan's allowance is unclear, and the release would be orchestrated in two systems.
- **Expo's GitHub Action `continuous-deploy-fingerprint`:** marked "not yet ready for use".
- **EAS Starter (US$19 a month):** breaks the cap.
- **A preview channel** for the developer's phone before the first user's: one more promotion step. Staging's flow test and CI are the safety net instead.
- **TestFlight external testing:**
  - needs Beta App Review;
  - reviewers would need a Google demo account, since the app has only Google sign-in;
  - it needs a privacy policy URL.
- **Ad hoc iPhone builds:** rejected in [ADR 0004](0004-native-expo-builds-android-first.md).

## The direction

- **Builds:**
  - **Android:** an APK through EAS internal distribution. Its install link requires signing in to Expo, so a leaked link can't install it.
    - EAS keeps the Android keystore. The developer stores a backup of it.
    - Its SHA-1 is registered with Google for sign-in ([ADR 0005](0005-sign-in-with-better-auth-and-native-id-tokens.md)).
  - **iOS,** from the iPhone step: a store-signed build submitted to TestFlight with EAS Submit.
  - The `android` and `ios` folders are generated, not committed, so the fingerprint stays reliable.
- **`ship-app`:**
  - It is the last job of `deploy-prod.yml` ([ADR 0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md)), and runs only after prod's healthy record is written.
  - It runs on Linux with the Expo token and asks for no AWS role.
  - It works out the fingerprint with Expo's CLI:
    - if an EAS build with that fingerprint exists, it publishes `eas update --channel production`;
    - otherwise it starts new builds (an APK, and from the iPhone step an iOS build submitted to TestFlight), and the change reaches phones inside them.
- **Contract revisions** ([ADR 0007](0007-rest-and-openapi-checked-against-every-supported-app.md)):
  - Each app release, an update or a build, tags its commit `app-rev-N`. The prefix can never match the `release-*` tags the prod roles trust.
  - The OpenAPI spec at that tag is the contract that bundle was built against.
  - oasdiff and the flow test check every `app-rev` tag at or above the minimum supported revision.
- **On the phone:**
  - The app checks for an update when it opens and when it returns to the foreground.
  - A rollback is applied at once, with a reload. A normal update is applied at the next cold start.
- **Undo:**
  - **A JavaScript change:** `rollback-app.yml` republishes the previous update. It reaches a phone the next time the app opens.
  - **A native change:** reinstall the previous APK, or pick it in TestFlight's "Previous Builds".
  - **A bundle that must leave support** gets "update required" ([ADR 0007](0007-rest-and-openapi-checked-against-every-supported-app.md)).
  - The 15-minute undo in HANDOFF §9 is the backend's. On the phone, undo waits until the app is next opened.
- **The app and the backend roll back independently** (Q22, found while writing this record, accepted by the user on 2026-12-10):
  - The app starts using a backend capability (an endpoint, a field, a value) only in a release *after* the one that added it is healthy in prod.
  - So rolling the backend back by one release ([ADR 0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md)) never takes away something the live app already calls.
  - Without the rule, an update shipped with `release-42` could call an endpoint that a rollback to `release-41` removes, until the app also rolls back at its next open.
  - The cost: a feature that changes both sides takes two releases. This is expand-then-contract between the app and the backend.
- **TestFlight internal testing, from the iPhone step:**
  - **Tester:** the first user becomes an App Store Connect user with the least role that makes them an internal tester. No review is needed.
  - **Fallback** (the user's): the first user's iPhone signs in to TestFlight with the developer's Apple account.
  - **Renewing builds:** a scheduled workflow builds and submits a fresh iOS build about every 60 days when none is newer, ahead of the 90-day expiry, and alerts if it fails.
  - **Cost:** the Apple Developer Program costs US$99 a year, a fixed store cost outside the cap ([ADR 0004](0004-native-expo-builds-android-first.md)).
- **The iOS Simulator test** (photos uploaded without GPS) runs only on app releases that change the fingerprint or the upload code, from the iPhone step on ([ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)).

## Consequences

- **Google sign-in** needs an Android OAuth client for each signing key's SHA-1 in use: the debug key, and EAS's key for the APK. From the iPhone step, an iOS client too. These are made by hand in Google's console (runbook, [ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)).
- **The first user may see part of the app's App Store Connect pages,** as an App Store Connect user.
- **Revisit when:**
  - the app goes to the stores at launch: Google Play and the App Store, with Sign in with Apple;
  - the Free plan's builds or update users run short;
  - Expo's GitHub Action becomes ready.

**2026-12-10, amended by The local slice ([ADR 0018](0018-local-slice-on-seaweedfs-elasticmq-a-dev-poller-and-a-local-debug-build.md)):**
- **EAS starts at the proof path.** The local slice runs a development build made on the developer's computer.
- **"The debug key"** above is the React Native template's debug key, which is public. Its Android OAuth client lives in a Google Cloud project used only for development, never beside prod's clients.
- **The Expo account** is needed from the proof path on, not before the local slice.
