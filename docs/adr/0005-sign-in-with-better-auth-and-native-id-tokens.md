---
status: accepted
date: 2026-12-09
---

# Sign-in runs on Better Auth inside Identity, from Google's ID token obtained natively

> **Amended on 2026-12-14 by [ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md):** the app is a web app. The browser gets Google's ID token from Google's sign-in button and sends it to Identity, and Better Auth checks it as below. The session is an httpOnly, Secure cookie on the app's own origin, not a token kept by a native app. The Android OAuth client and the debug key's SHA-1 are no longer needed.

The Identity module runs sign-in with Better Auth, an MIT-licensed library, in the backend. Its tables live in Identity's schema in our own Postgres. The app signs in with Google natively and sends Google's ID token to Identity once. Better Auth checks the token and issues our own session, which is kept in the database. Sign in with Apple, when it arrives, takes the same path. Decided in Identity and accounts (the user, 2026-12-09).

## Why

- **The user wanted speed.** Better Auth already provides the Google ID-token check, sessions, Expo support and test helpers, so it is about as quick as a hosted service.
- **It adds no outside service.** Sign-in data stays in the same database, region and backups as the Closet, under the same retention.
- **The developer sees how sign-in works:** the session table, the guard and token checks are in our code and database, which serves the learning goal for auth (HANDOFF §9).
- **Native ID tokens keep the backend small.** With native builds ([ADR 0004](0004-native-expo-builds-android-first.md)) there is no redirect, callback, cookie or sign-in domain. Identity verifies one token and answers with a session.

## Considered options

- **Hosted sign-in services** (research 07): Clerk, Auth0, Firebase Auth and Supabase Auth.
  - They were turned down first on privacy (deletion times, a US-only location, keeping the profile) and on cost (Supabase Pro at US$25 a month).
  - Clerk's free sessions also last a fixed 7 days.
  - Under the privacy baseline adopted later the same day (DD-4), Firebase Auth would be viable again. Better Auth was kept for the reasons above.
- **Amazon Cognito:** a user pool can't take a native Google token, and federation goes through a browser redirect.
- **Identity verifies Google's ID token itself** with a standard library and keeps its own session table (option A). This was the recommended direction, and it is the fallback and design debt DD-3's original direction.
- **The system browser running the backend's authorization code flow.** This keeps the scopes to `openid email`. In exchange it brings back a callback on our own domain, and a session handed back to the app through an app link.

## Consequences

- **The Account is fixed and the verifier can be replaced.**
  - The Account has its own id. A sign-in link is (provider, the provider's `sub`), never the email, and nothing links or merges Accounts by email.
  - The MVP has one link per Account, with room for more. A link is added only by a signed-in user.
  - Replacing Better Auth with option A keeps every Account. At most, users sign in once more.
- **Guards:**
  - Better Auth is imported only by Identity and by one sign-in module in the app. An architecture test fails otherwise.
  - The API guard is Identity's own: it asks Better Auth about the session. The community NestJS module's global guard is not used.
  - **Defaults changed:**
    - only the email and `sub` are kept, never the name or picture;
    - no linking by email;
    - no provider tokens are written, which a test proves;
    - no IP address or user agent is stored.
  - **Only the core is used:** no cookie cache, no secondary storage and no extra plugins. `testUtils` loads only in tests, and a test fails if any other configuration loads it.
  - Automated dependency updates run in CI, because Better Auth has had 49 security advisories, 4 of them critical.
- **What Google sends:** its native sign-in always shares the name and picture as well as the email. Identity drops them before anything is stored. HANDOFF §7 forbids keeping them, not receiving them.
- **The app's Google library** must use Android's Credential Manager, because the free library uses a deprecated API. Every signing key's SHA-1 (debug, the APK's release key and EAS's key) is registered with Google; a missing one makes sign-in fail on that build.
- **Sessions:**
  - They are kept in Identity's database, so deleting an Account ends them at once.
  - The app keeps the token in the phone's secure storage and sends it in a header.
  - A session ends after 90 days without use, and is renewed at most once a day.
- **Deletion:**
  - Deleting in the app needs a fresh sign-in.
  - No Google token is kept, so the app signs out of Google on the phone, and the confirmation email says where to remove the connection.
  - Apple's REST API revocation is written by Identity, since Better Auth lacks it. It exchanges the fresh Apple sign-in's code and revokes at once.
- **Tests:**
  - Isolation tests create Accounts A and B with `testUtils`, with real sessions and the real guard.
  - The ID-token check is tested with tokens signed by a test key.
  - Real Google is tried by hand on the Android build.
- **Risk (updated 2026-12-09):** the risk that Better Auth wouldn't run over the Aurora RDS Data API is gone. Postgres now runs on Neon over the standard protocol, and Better Auth takes a standard `pg` pool ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)). What remains is putting Better Auth's tables in Identity's schema, the first check on the local slice ([ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md)). The fallback is still option A behind the same interface.
- **Apple keeps HANDOFF's timing** (the App Store release), unless TestFlight's Beta App Review demands it sooner under guideline 4.8.
- **Design debt DD-3** records what this choice gives up.

**2026-12-09, amended by Data ownership, isolation and readiness for deletion ([ADR 0013](0013-data-kept-ready-for-deletion.md)):** deletion now changes sign-in in two steps.
- **When deletion starts,** Identity ends every session and also removes the sign-in link (provider, `sub`). It keeps only the email and the language, for the confirmation email. A new sign-in with the same Google account then creates a fresh Account with a new id, and the Operator's lookup by email may find two Accounts for a while.
- **Identity's `forget` still runs last,** after the confirmation email, and removes the rest.
- **Identity is not under row-level security** ([ADR 0012](0012-accounts-kept-apart-by-row-level-security.md)): it creates the account context, and Better Auth looks up sessions by token.

**2026-12-10, amended by The local slice ([ADR 0018](0018-local-slice-on-seaweedfs-elasticmq-a-dev-poller-and-a-local-debug-build.md)):**
- **The Android library** is `react-native-nitro-google-signin` (MIT, Credential Manager). The free "Original" `@react-native-google-signin` is built on Google's deprecated legacy SDK. The fallback is the paid "Universal" package from the same authors (US$79 a year). Either way the library stays inside the app's one sign-in module.
- **Local builds are signed with the React Native template's public debug key.** Its Android OAuth client, and the Web client ID that local builds send, live in a Google Cloud project used only for development. Identity's audience check in `staging` and `prod` never accepts that project's client IDs.
