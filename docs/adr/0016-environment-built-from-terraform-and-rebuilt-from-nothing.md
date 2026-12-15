---
status: accepted
date: 2026-12-10
---

# The environment is built from Terraform code, with a runbook for what can't be code, and proven by rebuilding staging from nothing

> **Amended on 2026-12-14 by [ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md) and design debt DD-11:** the environment holds one EC2 instance and its network in place of Lambda and API Gateway, and there is no `staging`. The rebuild drill needs a temporary environment. Terraform, Parameter Store, the bootstrap runbook and Neon's set-up stand. The measurement set's place, now in `staging`, is decided when Measurement is planned.

Everything that can be described as code is in Terraform:
- the AWS Organization and its accounts;
- the guardrails and the spending stop;
- each environment's AWS resources;
- the Neon projects;
- the DNS records.

What can't be code is written step by step in a bootstrap runbook. The proof that "the whole environment can be rebuilt from nothing, from what is written down" (HANDOFF §9) is a drill: `staging` is destroyed and rebuilt from the code and the runbook, and timed. Decided in Platform and delivery (the user, 2026-12-10). Accounts, Region and the spending stop are in [ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md); release and undo are in [ADR 0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md).

## Why

- **"The environment built from code" is a one-way door** (HANDOFF §11.2), and the Cloud learning outcome asks for a rebuild from nothing.
- **Terraform:**
  - It is the most used infrastructure-as-code tool: 18.3% in the Stack Overflow survey 2026, against OpenTofu 3.6% and Pulumi 2.0%. CDK and SST were not options in the survey (research 09).
  - One tool covers AWS, Cloudflare and Neon.
  - Since 1.10 and 1.11 it has ephemeral values and write-only arguments, so generated passwords never enter its state.
- **A drill, not a claim:** only rebuilding an environment from nothing shows that nothing lives outside the code and the runbook. `staging` runs the same code as `prod`, so rebuilding it proves `prod` can be rebuilt, without risking the first user's data.

## Considered options

- **AWS CDK:**
  - TypeScript like the rest, and its `LambdaDeploymentGroup` starts CodeDeploy deployments itself.
  - But it can't manage Neon or Cloudflare without a second tool or custom resources of our own.
- **OpenTofu:** the same language, open licence, and client-side state encryption. Less used. Terraform's licence (BUSL 1.1) allows this use.
- **Pulumi, SST:** general-purpose languages, but much less used. SST hides the AWS resources the developer wants to learn.
- **Secrets Manager** instead of Parameter Store: US$0.40 a secret, about US$5–6 a month for thirteen or more secrets, over a quarter of the cap. Its managed rotation doesn't cover Neon's roles anyway.
- **A Lambda function URL** instead of API Gateway: it has no custom domain without CloudFront in front.
- **Route 53** instead of Cloudflare DNS: US$0.50 a month per hosted zone, and domains on Cloudflare Registrar must use Cloudflare's nameservers anyway.
- **Cloudflare R2** instead of S3: no object versioning, so photos would have no recovery copy ([ADR 0013](0013-data-kept-ready-for-deletion.md)).

## The direction

**AWS services for each part**

| Part | Service |
|---|---|
| The API | API Gateway HTTP API, calling the `live` alias of the `api` function |
| Background work | SQS, a queue and a DLQ per kind of job, read by the `live` alias of the `jobs` function; EventBridge Scheduler ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)) |
| Postgres | Neon, one project per environment, outside AWS ([ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)) |
| Photos | S3 |
| Details | Bedrock, on the route [ADR 0010](0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md) allows |
| Email | SES, from our own domain |
| Secrets and configuration | Parameter Store |
| Release | CodeDeploy; release records in Parameter Store ([ADR 0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md)) |
| Logs, metrics, alarms | CloudWatch; the rest is decided in Telemetry that never holds a Closet |
| Domain and DNS | Cloudflare Registrar and DNS |
| Push | Decided in Consent and outside services |

**Terraform roots**

| Root | Account | Holds |
|---|---|---|
| `management` | Management | The Organization, the workloads unit, the accounts, the guardrail and stop SCPs, the budget and its action, Cost Anomaly Detection, IAM Identity Center and its permission sets, centralized root access |
| `bootstrap` | `staging` and `prod`, one state each | The state bucket, GitHub's OIDC provider, the deploy and rollback roles ([ADR 0015](0015-backend-release-promoted-by-release-tag-and-undone-by-alias.md)) |
| `env` | `staging` and `prod`, one state each, from shared modules | Everything in the table above, the Neon project, the DNS records |

- **State:**
  - Each root keeps its state in an S3 bucket in the account it describes, with S3's native lock file (`use_lockfile`) and versioning on.
  - `bootstrap` runs once per account with the developer's `Admin` permission set; afterwards it changes only through the same pipeline as the rest.
- **Providers:**
  - the AWS and Cloudflare providers;
  - Neon's own provider `neondatabase/neon`, still in beta and pinned to an exact version;
  - `random`, ephemeral.
- **Protection:**
  - `prevent_destroy` on the photo buckets, the measurement bucket, the Neon projects and the state buckets.
  - The prod deploy job fails on a plan that deletes or replaces any of them.
- **What Terraform leaves alone:**
  - It ignores the version each `live` alias points to.
  - The pipeline publishes versions and starts CodeDeploy, which Terraform has no resource for.

**Secrets**
- Every secret is a SecureString in Parameter Store, standard tier (no charge), under `/closet/<env>/...`. A function reads its own at cold start, and IAM limits each function to its path.
- **Generated passwords never enter Terraform's state:**
  1. Terraform generates each runtime role's password and the migrator's credential as ephemeral values, with Neon's ephemeral connection URI where it fits.
  2. It writes them through write-only arguments (`value_wo`).
  3. The platform migration creates or updates the roles with them ([ADR 0009](0009-module-data-access-drizzle-roles-and-migrations.md)).
- **Rotation is done by hand,** by a runbook (design debt DD-7).
- **GitHub holds only the tokens CI uses:** Neon's, Cloudflare's and Expo's. AWS needs none (OIDC).

**Front door, domain and email**
- **One domain,** bought through Cloudflare Registrar when the proof path first needs it.
  - DNS stays on Cloudflare, with records from Terraform.
  - Cloudflare's proxy is off.
  - It costs about US$0.90 a month and counts inside the cap.
- **The API:**
  - An HTTP API per environment, at `api.<domain>` and `api.staging.<domain>`, with a regional ACM certificate validated through DNS records on Cloudflare.
  - Stage throttling is the API limit in [ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md).
  - The app's builds call the domain, never an address AWS generates, so a rebuilt environment needs no new app build.
- **Email:** SES sends from the domain, with Easy DKIM (three CNAME records), SPF and DMARC. Production access is requested per Region; AWS answers within 96 hours.

**Storage and data**
- **Photos:** one S3 bucket per environment ([ADR 0013](0013-data-kept-ready-for-deletion.md)):
  - private, with Block Public Access;
  - versioning on, and old versions expiring after 7 days;
  - no server access logs and no CloudTrail data events.
- **The measurement set** lives in a bucket in the `staging` account. The measurement runs in `deploy-staging` with the staging role.
  - When the first user agrees to give photos, prod's `jobs` role copies them in and the set's `forget` removes them.
  - This is a narrow cross-account grant: `s3:PutObject` and `s3:DeleteObject` on that bucket only.
  - CI never reads production.
- **Neon:** one project per environment in `aws-ap-southeast-1`, on the Launch plan, set up as in [ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md) and [ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md):
  - compute fixed at 0.25 CU;
  - a 7-day restore window;
  - quotas if the Launch plan allows them;
  - the organization's spending email.

**People's access to AWS**
- **IAM Identity Center,** in the management account, signing in with MFA. There are no IAM users and no access keys anywhere, the developer's computer included. The developer uses `aws sso login` for short-lived credentials.
- **Permission sets:**

  | Permission set | Account | Used for |
  |---|---|---|
  | `Admin` | All | Bootstrap and break-glass only |
  | `Developer` | `staging` | Daily work |
  | `ReadOnly` | `prod` | Daily work |
  | `Rollback` | `prod` | The same narrow rights as `prod-rollback`, for running the rollback from the developer's computer when GitHub Actions can't run |

- **Root users:**
  - The management account's root user has a strong, unique password and MFA (a passkey or a hardware key), never has access keys, and is used only for tasks that only root can do, such as closing an account or recovering lost access to Identity Center. Its recovery details are stored safely.
  - With IAM's centralized root access for Organizations turned on, `staging` and `prod` carry no root credentials at all. A root-only task in them, such as removing a bucket policy that locks everyone out, is done from the management account through a short-lived root session.
- **The local slice:**
  - It calls Bedrock for real, through the developer's credentials in the `staging` account, where Bedrock's retention is set to `none`.
  - S3 and SQS stay on local emulators.
  - So the Organization, the `staging` account, Identity Center and the retention setting exist before the local slice starts.

**Rebuilding from nothing**
- **"Nothing"** means a new member account and a new Neon project. Data is not part of the rebuild; recovering data is [ADR 0013](0013-data-kept-ready-for-deletion.md)'s restore.
- **The bootstrap runbook** lists, step by step, what can't be code:
  1. signing up with "Sign up for AWS (advanced)", and securing the root user;
  2. creating the Neon, Cloudflare and Expo accounts and their API tokens, stored as GitHub secrets;
  3. Google's OAuth clients (console only; unused clients are deleted after six months);
  4. Apple's developer account and App Store Connect, at the iPhone step;
  5. buying the domain;
  6. asking for SES production access.
- **The drill:**
  1. `staging` is destroyed and rebuilt from the code and the runbook;
  2. its release and flow test pass;
  3. the time taken is noted in the worklog.
- **When the drill runs:** at the proof path, before the first user starts, and whenever the runbook changes. `prod` is never destroyed.

**GitHub Actions' allowance.** GitHub Free includes US$12 of Actions a month: Linux at US$0.006 a minute, macOS at US$0.062. A private repository without a payment method stops every workflow once that is spent, rollbacks included.
- The iOS Simulator test (photos uploaded without GPS) runs only on app releases that change the fingerprint or the upload code, from the iPhone step on. One run is about US$1.24.
- An alert fires at 75% of the allowance.
- The rollback runbook has a fallback: the same rollback script, run from the developer's computer with the `Rollback` permission set.

## Consequences

- **Checked in the build:**
  - whether the Launch plan can set Neon quotas;
  - whether an HTTP API integration accepts an alias-qualified Lambda ARN;
  - the new account's Lambda concurrency quota;
  - whether a budget action fires again in the same month ([ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md)).
- **Neon's provider is in beta:** it is pinned, and an upgrade is tried on `staging` first. If it breaks, the Neon project is created by the runbook and imported.
- **Runbooks this adds:**
  - bootstrap and rebuild;
  - rotating credentials;
  - lifting the spending stop;
  - rolling back, including from the developer's computer;
  - a release stopped by `verify`;
  - suspending Neon by hand.
- **Revisit when:**
  - Neon's provider leaves beta, or breaks;
  - a second developer joins: protected branches and tags, and wider permission sets;
  - the repository becomes public;
  - the measured Actions usage nears the allowance.
