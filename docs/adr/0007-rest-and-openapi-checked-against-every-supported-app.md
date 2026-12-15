---
status: accepted
date: 2026-12-09
---

# The app and the backend talk over REST with OpenAPI, checked against every app bundle still supported

> **Amended on 2026-12-14 by [ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md):** the app is a web app. Only a tab left open runs an older bundle, and the app answers "update required" by reloading. APK and TestFlight links no longer apply. The per-bundle check below is reshaped when milestone 13 is planned again.

The backend serves a REST API described by OpenAPI. The spec is generated from the NestJS code, committed and reviewed. The app calls the API through a TypeScript client generated from that spec. The app, the backend and the generated client live in one repository, so a change to the API and to its client lands in one pull request. Decided in Backend building blocks (the user, 2026-12-09).

Phones run older app code than the backend: an APK installed by hand, a TestFlight build, or an EAS Update not yet loaded. So compatibility is checked against each app bundle still supported, not against the newest one or only the oldest one.

## Why

- **The interface of every part is a one-way door** (HANDOFF §11.2), and this is the widest one. It needs a written contract that a machine checks.
- **Checking only the oldest app misses fields added later.** If bundle 1 lacks a field and bundle 2 uses it, removing the field breaks bundle 2 while the check against bundle 1 passes.
- **A spec diff checks the shape, not the journey.** A flow test with an old client checks that the journey still runs.
- **REST and OpenAPI are what most teams run and interviewers ask about.** Breaking-change checks on the spec are established practice.

## Considered options

- **tRPC:** end-to-end types without code generation. But it ties the app to the backend's TypeScript code, has only a community NestJS module, and leaves no spec to compare against an old app.
- **GraphQL:** too heavy for about fifteen endpoints.
- **Consumer-driven contract tests with Pact:** the standard heavier tool for this problem. With one app and one developer, the spec diff plus the flow test give most of its value without a broker.
- **Checking only the oldest supported app:** rejected for the reason above.

## Consequences

- **A contract revision per bundle:**
  - The app sends `X-App-Contract-Revision`, taken from the JavaScript bundle that is running. EAS Update can change the client on the same APK, so the native build number is not enough.
  - Every app release stores its revision together with the spec that bundle was built against.
- **Breaking changes:**
  - CI runs oasdiff from the spec of every supported revision to the new spec, and fails on a breaking change.
  - There is no version in the URL. Changes are additive. A field or endpoint is removed only after the last revision that uses it has left support, because a tester can keep an APK through many backend releases.
- **Leaving support:**
  - The backend keeps a minimum supported revision. Below it, it answers with a Problem Details "update required", and the app shows an update screen with the APK link or TestFlight.
  - Every bundle handles "update required" from the first build that leaves the developer's machine.
  - The minimum is raised only once the revision about to leave support is shown to handle it (below).
- **The flow test,** in CI, for every supported revision. That revision's client:
  1. signs in through that bundle's own Better Auth client, with an ID token signed by a test key;
  2. opens the Closet;
  3. asks for today's Suggestions;
  4. runs once more with the minimum raised above it, and must recognise "update required".

  The test-key token is accepted only by a verifier that exists in the backend's test setup, and still goes through Better Auth's real handler to create the session. A test fails if any other configuration loads that verifier.
- **Errors:** our own endpoints answer errors as Problem Details (RFC 9457). Better Auth's sign-in routes keep Better Auth's contract.
  - Those routes are outside our spec, so oasdiff can't see them; the flow test covers them.
  - When Better Auth is upgraded, one real Google sign-in is also tried on the APK or TestFlight build.
- **The build gains a generation step,** and a CI check fails when the committed spec drifts from the code.

**2026-12-10, amended by Platform and delivery (ADRs [0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md) and [0017](0017-app-delivered-through-eas-before-the-stores.md)):**
- **The flow test also runs on `staging` in every release,** on real infrastructure.
  - `staging` loads the test-key verifier, with a key of its own.
  - A check proves that `prod`'s configuration never loads it.
  - The earlier wording was: "A test fails if any other configuration loads that verifier."
- **"Every app release stores its revision together with the spec"** is done with git tags.
  - Each app release tags its commit `app-rev-N`, and the spec at that tag is the bundle's contract.
  - oasdiff and the flow test check every `app-rev` tag at or above the minimum supported revision.

**2026-12-10, amended by Testing strategy:**
- **The flow test covers the whole journey.** Between signing in and opening the Closet, that revision's client adds about 10 photos through the bundle's own upload queue, interrupted once and resumed from its store. The photos are read through the queue, the job runner and a fake Bedrock, and every photo must arrive exactly once.
  - The upload queue's logic imports no React Native, so the same code runs on the phone and, in the test, in Node.
  - Why: HANDOFF §11.5 point 2 asks for an automated test on every boundary the journey crosses. The upload and the reading were the two the flow skipped, and the riskiest (idempotency, DD-10).
- **On the local slice** it runs at the working tree's revision, the only one, since no `app-rev` tag exists yet. From the first tag, it runs for every supported revision.
- **Left to After the local slice:** whether the flow test on `staging` calls real Bedrock, and how each supported bundle's upload queue is run.
- **The earlier steps were:** sign in, open the Closet, ask for today's Suggestions, then "update required".
