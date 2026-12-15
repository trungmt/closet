---
status: accepted
date: 2026-12-14
supersedes: 0018
---

# The local environment runs Postgres and LocalStack in Docker Compose, with the same worker as prod

The developer's computer runs the whole journey with parity to prod, so that moving to the real environment changes configuration, not code. A Docker Compose file starts Postgres and LocalStack. LocalStack stands in for S3 and SQS. The backend's `api` and `worker` ([ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md)) and the web app's dev server ([ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md)) run against them. This replaces [ADR 0018](0018-local-slice-on-seaweedfs-elasticmq-a-dev-poller-and-a-local-debug-build.md).

Decided by the user on 2026-12-14, after their mentor suggested LocalStack. The facts are from research 10, which read LocalStack's pricing and changelog on 2026-12-10.

## Why

- **One tool for S3 and SQS,** in place of SeaweedFS and ElasticMQ, and one the mentor knows.
- **No poller to write.** The worker reads SQS the same way locally and in prod, so the dev-only poller and the test proving its contract are gone.
- **It passes the upload's checks once signature checks are on.** In research 10's runs, LocalStack answered 412 to `If-None-Match: *` through a presigned PUT that signs the header. With `S3_SKIP_SIGNATURE_VALIDATION=0` it refused, with 403, a PUT that dropped its signed header, a changed signature and an expired link. It accepted the AWS SDK's JSON protocol for SQS, with redrive to a DLQ, the visibility timeout and long polling.

## Considered options

- **SeaweedFS and ElasticMQ** ([ADR 0018](0018-local-slice-on-seaweedfs-elasticmq-a-dev-poller-and-a-local-debug-build.md)): no account, no token and no licence limit, and signature checks are on by default. Kept as the fallback.
- The other emulators weighed in ADR 0018 (MinIO, Floci, Garage, moto, S3Mock, MiniStack, RustFS, Versity Gateway) are not reopened.

## The direction

- **Described in files.** The Compose file starts the dependencies. Configuration and secrets come from the environment. A fresh clone comes up with the commands in the repo and the prerequisites listed in the start-the-build runbook.
- **Postgres 18** (`postgres:18.7`), the major version Neon uses for new projects ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)). An init script creates the roles of [ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md) and [ADR 0012](0012-accounts-kept-apart-by-row-level-security.md).
- **LocalStack:**
  - The image is pinned to a dated release, starting from `localstack/localstack:2026.11.3`, never `latest`. Since 23 Mar 2026 the image quits without `LOCALSTACK_AUTH_TOKEN`.
  - Only S3 and SQS are started.
  - `S3_SKIP_SIGNATURE_VALIDATION=0`, so presigned links are checked as S3 checks them.
  - `SQS_ENABLE_MESSAGE_RETENTION_PERIOD=1`, so message retention is enforced.
  - A script in the repo creates one private, versioned bucket, and the Details queue with its DLQ under the same redrive policy as in AWS.
- **The plan is LocalStack's free Hobby plan** (the user, 2026-12-14). It allows CI. The developer uses a personal auth token, and CI uses a CI auth token kept in GitHub's secrets.
- **CI starts the same Compose file** (`docker compose up --wait`), as decided in Testing strategy.
- **Bedrock is called for real** from the developer's computer, through SSO credentials, in an AWS account where retention is `none`. Which account is open at milestone 6 (below). Tests use the fake Bedrock, an HTTP server whose answers are recorded from real Bedrock.
- **Google sign-in locally** uses a Web client in a Google Cloud project used only for development. Its allowed origins are `localhost` and the HTTPS origin the phone uses ([ADR 0019](0019-a-responsive-web-app-in-react-and-vite.md)).

## Consequences

- **The Hobby plan forbids commercial use.** Revisit before the app earns money. Then choose between LocalStack's Base plan (US$39 a month billed yearly, or US$45 monthly, read 2026-12-10) and a return to SeaweedFS and ElasticMQ.
- **Every computer and CI need a LocalStack account and token.** The start-the-build runbook lists them.
- **Checked when milestone 3 starts:** research 10 ran its S3 and SQS checks on LocalStack 4.14.0, the last community image. The pinned image must pass the same checks before the upload is built on it: the 412, the refusals with signature checks on, and redrive to the DLQ.
- **Not proven locally:**
  - LocalStack serves an anonymous GET on a private bucket, even with signature checks on. That the photo bucket blocks public access is proven on real S3, by Terraform's settings and a test, when step 2 is built.
  - Real S3's handling of checksums. LocalStack accepted the SDK's default presigned PUT, which carries a CRC32 parameter; real S3 was not tested.
- **Open at implementation:**
  1. **Which AWS account Bedrock is called in from the developer's computer** (milestone 6).
     - Recommended: a `dev` member account that holds no deployed environment, with Bedrock's retention set to `none` and a small budget of its own. Accounts cost nothing, and it keeps the developer's credentials away from prod's data.
     - Left because no AWS account is needed before milestone 6.
- **Revisit when** any one of these holds:
  - the app is about to earn money;
  - LocalStack changes the Hobby plan's terms;
  - LocalStack stops matching S3 or SQS on a check the upload or the worker relies on. The fallback is SeaweedFS and ElasticMQ, as in ADR 0018.
