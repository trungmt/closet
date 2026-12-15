---
status: accepted
date: 2026-12-10
---

# AWS runs as our own Organization in Singapore, and spending is stopped by our own limits and a budget action, not by AWS's spend limit

> **Amended on 2026-12-14 by [ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md) and design debt DD-11:** the backend runs on EC2 and there is no `staging` account for now. The list of allowed services must let EC2 in. The stop at US$12 must rise, because the instance alone costs more, and the worst-month estimate is redone. The amount and what the stop denies are decided when step 2 is planned again. The US$20 cap is no longer strict (the user, 2026-12-14). Bedrock's account for local calls is open in [ADR 0021](0021-local-environment-on-localstack.md).

The developer signs up with "Sign up for AWS (advanced)". The standard account this creates becomes the management account of an AWS Organization of our own, with two member accounts, `staging` and `prod`. Everything we run and store lives in ap-southeast-1 (Singapore). AWS's spend limit is not used, because it exists only in the new sign-up's project accounts, which cannot hold the OIDC provider that GitHub Actions needs. Spending is kept in check by four things: guardrail SCPs, a limit on each part that can run away, alerts, and an automatic stop at US$12 of actual AWS spend, with Neon kept under its own quotas so that the whole bill stays under US$20 even in the worst month. Decided in Platform and delivery (the user, 2026-12-10).

The user's goal, in their words: never a surprise bill such as US$1,000, because there is no money to pay it. Facts are from research 09 unless another source is named.

## Why

- **The spend limit and GitHub OIDC can't both be had.** A project account's AWS-managed SCPs deny `iam:*Provider*`, so it can't create the IAM OIDC provider that GitHub Actions needs. The pipeline would then need an IAM user's long-lived access keys stored in GitHub. That breaks the CI decision (short-lived roles per environment, each trusting only this repository and its deploy branch). Leaked long-lived keys are also the usual way a small account ends up with a large bill.
- **The spend limit doesn't do what the user needs:**
  - It covers AWS only. Neon bills separately.
  - It reads the same billing data as any budget, refreshed up to 3 times a day, 8–12 hours apart.
  - Its early controls deny Lambda invocations and Bedrock about 4–7 days *before* the limit, on a forecast.
  - Its minimum is "the greater of $20 or AWS's conservative estimate".
  - AWS describes it as made for experiments, fit for production only "when it is acceptable to have a brief pause".
- **Project accounts also fix the Region to Sydney** for a Vietnamese contact address. A published server-to-server measurement (secondary, WonderNetwork, 9–10 Dec 2026) gives about 31 ms from Ho Chi Minh City to Singapore, against about 132 ms to Sydney.
- **What actually stops a US$1,000 bill is a limit on the rate of spending, not a reaction to billing data.** Billing data lags by hours, so whatever runs during the lag decides the overshoot. A limit on each part bounds that rate at once. A stop on billing data then ends the spending for the rest of the month.
- **A standard Organization with a management account and one account per environment** follows AWS's multi-account guidance. Each environment then has its own IAM boundary, and the guardrails apply to every role in it, including one whose credentials leak.

## Considered options

- **(a) Project accounts with AWS's spend limit** (the user's first choice in round 1, before research 09).
  - Pros:
    - AWS keeps the ceiling, with nothing of ours to misconfigure.
    - Notices at 50%, 75% and 90%, plus a 10-day forecast.
  - Cons:
    - No GitHub OIDC, so long-lived keys sit in GitHub.
    - The Region is Sydney.
    - No Cost Anomaly Detection.
    - Neon isn't covered.
    - The same billing lag applies.
    - Forecast-driven pauses can stop Lambda and Bedrock days before the limit.
    - At the limit, everything stops, and data is deleted after 90 days of inaction.
    - Leaving later means activating advanced features, which can't be undone.
- **(b) Our own Organization with our own limits and stop** (chosen).
  - Pros:
    - OIDC and Singapore.
    - Guardrail SCPs stop leaked credentials from starting costly services.
    - The limits bound spending at once, whatever the billing lag.
    - The stop is targeted, so the app keeps serving the Closet list and today's Suggestions. It is undone by detaching one policy.
    - All of AWS's cost tools are available, Cost Anomaly Detection included.
  - Cons:
    - The stop is ours to configure. A mistake in it means no stop, so a drill proves it (Consequences).
    - More set-up: the Organization, the SCPs, the budget and its action.
    - API Gateway requests and Neon keep charging during a stop, within their limits.
    - The total can pass US$20 only if the Launch plan can't set Neon quotas and Neon also runs away (below).
    - Forecast alerts need 5 weeks of data.

## The direction

**Accounts**

| Account | Holds | Runs |
|---|---|---|
| Management | The Organization, consolidated billing, the budget and its stop, the SCPs, Cost Anomaly Detection | Nothing of the app |
| `staging` | A full copy of the environment, with its own Neon project | Every release first |
| `prod` | The live environment and the first user's data | Releases that passed staging |

- `staging` and `prod` sit in one organizational unit for workloads, so each SCP is attached once.
- How the developer signs in to AWS, and the bootstrap runbook, are decided in Platform and delivery after this record.

**Region**
- Lambda, API Gateway, SQS, EventBridge Scheduler, S3, Parameter Store, SES and the Neon projects all live in ap-southeast-1 (Singapore). This settles the open point in [ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md).
- **Bedrock follows [ADR 0010](0010-judgments-take-the-whole-item-and-answer-with-versioned-verdicts.md)'s rule:** a cross-Region route is used only once AWS's documents confirm it keeps nothing.
  - In Singapore, Claude Haiku 5.5 is reachable only through the Global profile.
  - Sydney has the `au.` profile, and Nova Lite in-Region.
  - The Region SCP allows the Bedrock inference calls that the chosen route needs.

**Guardrail SCPs, always on for the workloads unit**
- Deny every Region except ap-southeast-1, apart from AWS's global services and the Bedrock route.
- Allow only the services the app uses: Lambda, API Gateway, SQS, Scheduler, S3, Parameter Store, KMS, CloudWatch and Logs, CodeDeploy, SES, Bedrock, IAM, STS, ACM. EC2, SageMaker and the rest are denied, so a leaked credential can't start them.
- Deny leaving the Organization.

**Limits on each part that can run away.** These are starting values. The build may tune them, but any change recomputes the estimate below.

| Part | Limit in `prod` | Limit in `staging` | Owner |
|---|---|---|---|
| API | HTTP API stage throttling: 1 request a second, burst 20 | 0.2 a second, burst 5 | Platform |
| Background jobs | SQS event source maximum concurrency 2 per queue | Same | Platform |
| Bedrock | At most 600 requests a day in total, counted before each request | 100 a day | Item reading |
| New Items | At most 300 a day per account; past that, the upload slot is refused with its reason | Same | Closet |
| Photo size | The presigned PUT is signed for at most 10 MB | Same | Closet |
| Neon | Compute fixed at 0.25 CU (minimum and maximum); a quota of 150 active hours a month, if the Launch plan allows quotas | 0.25 CU; 20 active hours a month | Platform |
| Schedules | As designed ([ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md)) | Off, except while a test runs | Platform |

- **Bedrock:**
  - The release measurement in CI ([ADR 0011](0011-judgments-measured-on-our-own-labelled-sets.md)) calls Bedrock from the runner. It is bounded by the set's size: about 60 photos × 2 runs per release.
  - When the daily Bedrock count is reached, readings wait for the next day and an alert fires. Nothing is marked failed for it.

**Alerts**
- AWS Budgets, in the management account, on the whole Organization's month-to-date cost before credits, so credits never hide a runaway: emails at US$8 and US$12 actual.
- Cost Anomaly Detection on every account.
- Neon's spending notifications for the organization: emails at 80% and 100% of US$8.
- Hitting any limit above raises an alert (Telemetry that never holds a Closet).

**The stop at US$12**
- When the Organization's actual AWS spend for the month reaches US$12, a budget action in the management account attaches a "stop" SCP to the workloads unit, at once and without approval.
- **What the stop denies,** scoped by resource so Terraform's state and deployments keep working:
  - `bedrock:InvokeModel` and its streaming form, which also covers the Converse API;
  - `s3:GetObject` and `s3:PutObject` on the photo buckets and the measurement bucket. A presigned link is checked against its signer's permissions when it is used, so links already handed out stop working too;
  - `sqs:SendMessage` and `sqs:ReceiveMessage` on the job queues. Scheduler sends through a role in our account, so the Morning reminder stops as well;
  - `ses:SendEmail` and `ses:SendRawEmail`.
- **What keeps charging during a stop:**
  - **API Gateway requests and `api` invocations.** API Gateway invokes Lambda as an AWS service, which SCPs don't restrict, so requests are still answered. Bounded by the throttling: at most about US$0.33 a day in `prod` and US$0.11 in `staging`.
  - **Neon compute,** whenever `api` touches Postgres. SCPs don't reach Neon. At most about US$0.64 a day per project at 0.25 CU. Only a Neon quota, if the Launch plan allows one, stops it; otherwise the developer suspends it by hand after Neon's email.
  - **Storage:** photos and their old versions, logs, state. A few cents a month.
  - **Everything spent before the stop fired** (the lag, below).
  - **Fixed costs:** the domain (inside the cap); the Apple Developer Program (outside the cap, [ADR 0004](0004-native-expo-builds-android-first.md)).
  - EAS and GitHub stay on free plans, set so they stop rather than bill. This is checked when those accounts are created.
- **What the first user sees during a stop:**
  - The app opens, and the Closet list and today's Suggestions still load from Postgres.
  - Pictures don't load, adding photos fails, and new Items get no Details.
  - No Morning reminder or email goes out.
  - A deletion pauses, and the hourly sweep resumes it after the stop is lifted.
- **Lifting it (a runbook):**
  1. Find the cause from the alerts and logs.
  2. Detach the stop SCP from the management account. SCPs never apply to the management account itself.
  3. Ship the fix through the normal release. A release can't pass while the stop is attached, because staging's checks use S3, SQS and Bedrock.
  4. Make sure the stop is armed again for the rest of the month. Whether a budget action that has already run fires again in the same month is checked in the build.

## The lag: 8–12 hours or more

- **AWS Budgets reads billing data that AWS refreshes up to 3 times a day, 8–12 hours apart.** So the stop, and the US$8 and US$12 emails, fire up to about 12 hours after the spend crosses the mark. AWS promises no maximum for how late usage reaches billing data, so the figures below allow 24 hours.
- **During the lag, nothing but the limits holds spending back.** At the limits' full rate, AWS spending grows by at most:
  - about US$0.68 a day in `prod` and US$0.22 in `staging`, so US$0.90 a day;
  - about US$0.45 in 12 hours and US$0.90 in 24 hours above the US$12 mark.
- **Cost Anomaly Detection** runs about 3 times a day with up to 24 hours of delay. A new monitor needs 24 hours, and a new service 10 days of history.
- **Forecast alerts** need 5 weeks of data, so during the first 5 weeks only actual spend counts.
- **Neon:**
  - If its quotas work on Launch, usage metrics update every 15 minutes and can take up to an hour to count.
  - The timing of its spending emails isn't published.
- **The limits act at once,** independent of any billing data.

## Assumed cost estimate: the worst month

These are **assumed estimates, not measurements.** They show the most each part can cost if it is hammered at its limit, around the clock, for a whole month (30.4 days), with no stop. Prices are list prices for ap-southeast-1 from AWS's Price List files (late November to early December 2026, research 04 and 09), Neon's pricing (research 08) and ADR 0008's Bedrock assumptions.

**Assumptions**
- **API:** each request takes 300 ms at 1 GB on x86 Lambda (US$0.0000166667 per GB-second, US$0.20 per million requests). HTTP API costs US$1.25 per million requests.
- **Free amounts:** Lambda's always-free amounts (400,000 GB-seconds and 1 million requests a month) are counted once for the whole Organization, and given to `prod`.
- **Bedrock:** a request costs about US$0.00043. This assumes Claude Haiku 5.5 on the Global profile at US$0.10 and US$0.50 per million input and output tokens, with about 3,300 input and 200 output tokens per request.
- **Jobs:** each Details job runs 5 s at 1 GB.
- **Photos:** each is at most 10 MB, at US$0.025 per GB-month. Storage builds up over the month.
- **Logs:** about 1 KB per request, which stays inside CloudWatch's 5 GB free amount.
- **Neon:** US$0.106 per CU-hour and US$0.35 per GB-month, with 1 GB stored.
- **Domain:** the .com wholesale fee of US$10.97 a year (secondary source).

| Part | `prod` | `staging` | Working |
|---|---|---|---|
| API (HTTP API and `api`) | ≈ US$10.09 | ≈ US$3.40 | `prod`: 2.63 M requests; US$3.29 + US$0.33 + US$6.47 |
| Bedrock from the app | ≈ US$7.84 | ≈ US$1.31 | 18,240 and 3,040 requests |
| Bedrock from CI measurement | | ≈ US$1.55 | 30 releases × 120 requests |
| `jobs` | ≈ US$1.52 | ≈ US$0.25 | 91,200 and 15,200 GB-seconds |
| S3 | ≈ US$1.19 | ≈ US$0.10 | `prod`: 300 photos a day × 10 MB, about 45 GB on average |
| CloudWatch Logs, SQS, Scheduler | US$0 | US$0 | Inside free amounts |
| Neon | ≈ US$19.70 | ≈ US$19.70 | Awake all month at 0.25 CU |
| Domain | ≈ US$0.91 | | |
| **Total** | **≈ US$41** | **≈ US$26** | |

- **With the stop,** AWS spending ends near US$12 plus the lag: at most about US$12.90.
  - **With Neon's quotas** (150 active hours in `prod`, at most about US$3.98; 20 in `staging`, about US$0.53; storage about US$0.70), the worst month is about US$12.90 + US$3.98 + US$0.53 + US$0.70 + US$0.91 ≈ **US$19**, under the US$20 cap.
  - **If Launch can't set quotas and Neon also runs away,** the worst month is about US$12.90 + US$39.40 (both Neon projects awake all month) + US$0.91 ≈ **US$53**. That is above the cap, but far from US$1,000, and Neon's emails come first.
- **A normal month is about US$3–5:**
  - Neon's hourly sweep, about US$1.60;
  - Neon while the app is used;
  - the domain;
  - a few cents of Bedrock and S3.
- **The real figure is measured every month and compared with this table:**
  - Cost Explorer by account and service;
  - Bedrock by its per-purpose inference profiles;
  - Neon's usage per project.

  The comparison is noted in the worklog.

## Consequences

- **The stop is proven by a drill before the first user starts:**
  1. Attach the stop SCP to `staging`.
  2. Check that a Bedrock call, a photo read and write, a queue send and an email each fail.
  3. Check that `api` still answers.
  4. Detach it, and check that a release passes.
- **Checked when the Neon projects are created:** whether Launch can set per-project quotas (`active_time_seconds`). If it can, quotas are set from code. If it can't, Neon's only automatic guard is its 0.25 CU size; a runaway is stopped by hand after Neon's email. This stays until Neon ships the automatic project suspension it calls "coming soon".
- **Other build checks:**
  - whether a budget action fires again in the same month after it has run once;
  - the new account's Lambda concurrency quota (forum reports say 10; the default is 1,000);
  - that EAS and GitHub can't bill beyond their free plans.
- **Other records this changes,** amended when Platform and delivery resolves:
  - [ADR 0008](0008-background-work-on-sqs-and-eventbridge-scheduler.md) gains the Bedrock daily count, the New Items limit and the maximum concurrency;
  - [ADR 0006](0006-postgres-on-neon-over-the-standard-protocol.md)'s Region is settled as Singapore.
- **Revisit when:**
  - Neon ships automatic suspension;
  - AWS offers a spend limit to standard Organizations;
  - a second user arrives (the limits are raised and the estimate recomputed);
  - the measured monthly cost moves away from this table.

**2026-12-10, changed in the same session (Q16 in Platform and delivery):** the stop was lowered from US$15 to US$12, the emails from US$10 and US$15 to US$8 and US$12, and Neon's quotas were added. The first version's stop at US$15 covered only AWS: with both Neon projects running away, the total could reach about US$56 without quotas, or about US$22 with them. At US$12 with quotas, the worst month is about US$19.
