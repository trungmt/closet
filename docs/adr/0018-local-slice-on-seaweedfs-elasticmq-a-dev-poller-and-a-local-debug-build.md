---
status: superseded by 0021 (2026-12-14)
date: 2026-12-10
---

# The local slice runs on SeaweedFS, ElasticMQ, a dev-only job poller and a local debug build

> **Superseded on 2026-12-14 by [ADR 0021](0021-local-environment-on-localstack.md):** LocalStack replaces SeaweedFS and ElasticMQ, the worker of [ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md) replaces the dev-only poller, and the web app of [ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md) replaces the local debug build. SeaweedFS and ElasticMQ stay the fallback. Postgres 18, the fake Bedrock and CI starting the same Compose file carry over into ADR 0021.

The local slice (HANDOFF §10) runs the journey on the developer's computer and Android phone, with dev/prod parity, so that moving to the real environment changes configuration, not code. Decided in The local slice (the user, 2026-12-10), from the facts in research 10 and research 11.

## The direction

- **Described in files.** A Docker Compose file starts the dependencies. The backend and Metro run on the host, with Node pinned to the Lambda runtime's major version. Configuration and secrets come from the environment. A fresh clone comes up with the commands in the repo and the listed prerequisites.
- **Postgres 18** (`postgres:18.7`), the major version Neon has made the default for new projects. Neon projects are created at 18 ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)). An init script creates the roles, as decided in ADRs 0009 and 0012.
- **SeaweedFS** stands in for S3: one private, versioned bucket, reached path-style.
  - It answers 412 to `If-None-Match: *` through a presigned PUT that signs the header.
  - By default it rejects a PUT that drops its signed header, a changed signature, an expired link and an anonymous read.
  - The S3 client sets `requestChecksumCalculation: "WHEN_REQUIRED"` in every environment. With the SDK's default, a presigned PutObject URL carries the CRC32 of an empty body, and SeaweedFS rejects the real upload. AWS documents this setting for S3-compatible services. What real S3 does with the default URL was not tested.
- **ElasticMQ 1.7.1** stands in for SQS, with the Details queue and its DLQ under the same redrive policy as in AWS.
- **A dev-only job poller,** in its own workspace and never deployed, replaces the event source mapping and EventBridge Scheduler.
  - It long-polls the queue and calls the `jobs` handler in process with a batch.
  - It keeps AWS's contract:
    - on success it deletes the batch;
    - with `ReportBatchItemFailures`, it keeps only the messages named in `batchItemFailures`;
    - when the handler throws or returns something invalid, it deletes nothing;
    - redrive is left to the queue.
  - A test proves the poller keeps that contract.
  - It also fires the hourly sweep on an interval set in configuration.
  - `jobs` keeps its native Lambda handler. It does not go through the Lambda Web Adapter, where a response that isn't JSON counts as success for the whole batch.
- **Bedrock is called for real** in the `staging` account through the developer's SSO credentials, where retention is `none` ([ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)). Tests use a fake Bedrock.
- **The app** is a development build made on the developer's computer with `npx expo run:android`. It loads JavaScript from Metro over the same Wi-Fi.
  - It is a debug build, so it may call the computer's LAN address over plain HTTP. Release builds are left unchanged.
  - It reads the backend's address from `EXPO_PUBLIC_API_URL`. Presigned links are signed for a host the phone can reach.
  - On an Android 17 phone, the "local network" permission is granted at first launch.
  - The computer needs JDK 17, Android SDK Platform 37 and Build-Tools 37 (Expo SDK 58).
- **Google sign-in for local builds:**
  - A local build is signed with the React Native template's debug key. Its SHA-1 is public and shared by every Expo and React Native project.
  - Its Android OAuth client, and the Web client ID that local builds send to Identity, live in a Google Cloud project used only for development.
  - Prod's Web client ID never accepts a token minted for a public key.
- **EAS starts at the proof path,** with the APK built by `ship-app` ([ADR 0017](0017-app-delivered-through-eas-before-the-stores.md)). The Expo account is needed from then on.

## Why

- **Parity where the design relies on it.** The upload's idempotency rests on `If-None-Match: *` and on presigned signatures. An emulator that lets a PUT without its signed header overwrite an object would hide an app bug that S3 would expose.
- **The same handler, under AWS's contract.** AWS's tools don't poll SQS locally. A small poller that copies the documented contract keeps the `jobs` code unchanged, and is the only part that differs from AWS.
- **Fast native iteration.** The slice adds several native libraries at the start. Each EAS development build would use one of the Free plan's 15 Android builds a month, behind a queue of 90 minutes or more at peak.
- **Nothing locks in.** Every choice here is configuration or dev tooling. The product code sees the same S3 and SQS interfaces as on AWS.

## Considered options

- **MinIO:** it has had no official image since 2025, and its successor needs a licence file.
- **LocalStack** for S3, SQS and Lambda's event source mappings: the current image needs an auth token, and the free plan forbids commercial use. The last tokenless image (4.14.0) gets no updates.
- **Floci** (MIT; S3, SQS and Lambda event source mappings, run through the Docker socket): one tool for everything, but its repository was created in February 2026. It checks presigned signatures only after a setting is changed.
- **Garage:** it ignores `If-None-Match: *` and overwrites the object, and it has no versioning.
- **moto, S3Mock, MiniStack:** they accept a presigned PUT sent without its signed header. S3Mock also departs from AWS on a conditional PUT after a delete.
- **RustFS or Versity Gateway:** both pass the same checks as SeaweedFS. RustFS reached 1.0 only this year; Versity is a gateway over a file system. Either is the fallback if SeaweedFS fails.
- **serverless-offline-sqs:** it needs the Serverless Framework, and it deletes the whole batch where AWS would count the batch as failed.
- **An EAS development build:** it needs no local toolchain and is signed with EAS's private key, but it costs a build and a queue wait for every native change.

## Consequences

- **Not proven locally:** Lambda's batching, concurrency and timeouts; real S3's handling of checksums; the event source mapping itself. All of these are checked on `staging` from the proof path.
- **ElasticMQ 1.7.1 doesn't enforce message retention.** No local test may rely on it.
- **A second set of Google OAuth clients** in the development project is made by hand, and listed in the bootstrap runbook ([ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md)).
- **Revisit when:**
  - SeaweedFS stops matching S3 on a check the upload relies on;
  - ElasticMQ 2.0 becomes stable;
  - the local debug build can't reach the computer on the developer's phone;
  - Expo raises the SDK or Build-Tools versions it needs.

**2026-12-10, amended by Testing strategy:**
- **CI starts the same Compose file** (`docker compose up --wait`), not service containers declared again in the workflow.
  - The environment is then described in one place.
  - Every pull request re-proves, for the backend, that a fresh clone with no volumes comes up.
- **The fake Bedrock is an HTTP server.** Item reading's real client points at it through configuration, so the SDK and its settings (`maxAttempts: 1`, the timeout) are the real ones. It counts the requests that would reach Bedrock. Its answers are recorded from real Bedrock in `staging`.
