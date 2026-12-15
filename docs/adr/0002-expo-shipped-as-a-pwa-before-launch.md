---
status: superseded by 0004 (2026-12-09)
date: 2026-12-08
---

# The app is written in Expo and shipped as a PWA until launch

> **Superseded on 2026-12-09 by [ADR 0004](0004-native-expo-builds-android-first.md):** the PWA is dropped. The app ships as native builds, an APK on Android first and TestFlight on the iPhone later. Nothing below constrains the design any more.

The app is written once in Expo (React Native with TypeScript). Until launch it ships to both phones as a web build, a mobile-first progressive web app: the user scans a QR code, opens the link and adds the app to the Home Screen. Native builds from the same code wait for the store release at launch (HANDOFF §11.8).

## Why

- **No paid Apple account before the first user.** A PWA needs no Apple Developer Program fee and no ad hoc device registration. Apple's web push needs no developer account either.
- **The app's release gets the same undo as the backend's.** A web release is a static deploy, undone in minutes. An EAS Update rollback lands only after one or two cold starts.
- **Push subscriptions can be deleted on our side.** The Expo push service keeps per-device tokens with no documented deletion, which strains the 30 days in §7.
- **Writing in Expo keeps the native route open.** The UI need not be rewritten at launch. A pure PWA would need a rewrite or a Capacitor wrapper.

## Considered options

- **Native Expo builds from the start**, as the earlier research planned. These need the US$99 Apple fee before the first user, plus device registration and EAS Update's slower rollback.
- **A pure web PWA, wrapped with Capacitor at launch.** It avoids a rewrite too, but leaves the developer's Expo experience unused, and stays a web app inside a native shell.

## Consequences

- **iPhone limits come from Safari, not from Expo:**
  - web push works only once the app is on the Home Screen (iOS 16.4 or later);
  - iOS never offers to install a web app, so the app shows how to add it;
  - permissions go through the browser's APIs.
- **Web-only code sits in web-specific files:** the service worker, the web push subscription and the install guide. Sending push uses web push (VAPID) from the backend, not the Expo push service.
- **Sign-in on the web is run by the backend:** the authorization code flow with PKCE, and a session kept in an `httpOnly` cookie. At launch, native builds add a second adapter that hands the backend Google's ID token. The Identity module itself doesn't change.
- **The app and the API need one registrable domain** of our own, because Safari blocks third-party cookies. The domain is a small fixed cost. WebKit also caps cookies at 7 days when the API's host is CNAME-cloaked or sits on a "third-party IP address", so whether the app and the API share one origin is decided in Platform and delivery.
- **Batch capture with the camera is deferred** (design debt DD-2 in [`docs/design-debt.md`](../design-debt.md)). On the iPhone PWA, Items come from the photo library, with many photos picked at once.
- **To verify before the local slice:** the design map's research ticket Can a PWA carry the app on the first user's iPhone?. It found no step that primary sources rule out. Three rest only on secondary sources or show bugs: the Google redirect, push subscriptions, and uploads in the background. A blocker found on a real iPhone reopens this decision.
- **The risky steps are tried during the build,** on Android first and on an iPhone when one is at hand, not before the build starts (the user, 2026-12-08). Android doesn't show the iPhone's risks, so a late finding lands in code already written: the sign-in adapter, the push sender or the upload client.
- **The first user's iPhone runs iOS above 18.4,** so Screen Wake Lock and Declarative Web Push are available.
- **Proposed, not yet confirmed:** a check on a real iPhone before the first user starts, which would change a line in HANDOFF §11.5. It is decided in Platform and delivery.
