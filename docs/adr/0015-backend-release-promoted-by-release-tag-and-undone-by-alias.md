---
status: accepted
date: 2026-12-10
---

# The backend is released through staging, promoted to prod by a release tag, and undone by moving the aliases back to the last healthy versions

> **Amended on 2026-12-14 by [ADR 0020](0020-backend-on-one-ec2-instance-with-a-job-worker.md) and design debt DD-11:** there is no `staging`, and no Lambda aliases. CI builds the image once, the image that passed CI is deployed to prod, and undo runs the previous image. The mechanism is decided when step 2 is planned again. The build-once rule and OIDC deploy roles stand; the release-tag promotion and the alias rollback below do not.

Every merge to `main` runs one release: the backend is built once, deployed to `staging` and tested there. A small job then tags that exact commit `release-N` and starts the prod deployment on that tag. Prod first checks GitHub's own record that staging passed with that exact artifact, and only then asks AWS for the prod role. The prod role trusts only release tags, so neither a pull request job nor the staging job can obtain it. Each release that stays healthy in prod has its Lambda versions recorded. Undo is a separate workflow that only moves the `api` and `jobs` aliases back to the versions recorded for the previous healthy release. Worked out in Platform and delivery (the user, 2026-12-10).

Accepted by the user on 2026-12-10, with Q15 (the order of steps inside each deploy job), Q13 (Terraform) and Q17 (what an alias-only rollback covers). The environment itself is in [ADR 0016](0016-environment-built-from-terraform-and-rebuilt-from-nothing.md), and the app's delivery in [ADR 0017](0017-app-delivered-through-eas-before-the-stores.md).

Accounts, Region and the spending stop are in [ADR 0014](0014-own-aws-organization-in-singapore-with-our-own-spending-stop.md).

## Why

- **Staging before prod** (Q2): infrastructure changes, IAM included, take effect the moment they are applied. An IAM role is shared by the old and new Lambda versions, so a change that removes a permission breaks the live app before any traffic check runs. Staging also runs the flow test on real infrastructure and hosts the rebuild drill. Its normal cost is about US$0.07 a month.
- **The user's rules for deploy rights** (Q4):
  - separate staging and prod roles, each trusting only this repository and what may deploy;
  - `id-token: write` only on the jobs that deploy;
  - a pull request job and the staging job must both be refused by AWS when they ask for the prod role;
  - on GitHub Free with a private repository, IAM trust is what blocks deploy rights.
- **What GitHub Free allows:**
  - Private repositories on Free have no Environments, so a job's OIDC subject (`sub`) is only the repository plus its ref (`ref:refs/heads/main`, `ref:refs/tags/<tag>`) or `pull_request`.
  - AWS checks only `sub` and `aud` (research 09 §4).
  - Two jobs running on `main` are therefore the same to AWS.
  - A release tag gives prod a ref of its own, using only the default subject formats GitHub documents.
- **Established practice:**
  - The same artifact is built once and promoted through the environments ("only build your binaries once", Humble and Farley, *Continuous Delivery*, ch. 5).
  - Work flows through one trunk with short-lived branches (DORA's trunk-based development capability).

## Considered options

- **Prod only, no staging.**
  - Pros: one deploy role trusting `main` works with GitHub's default subject; less set-up; shorter releases.
  - Cons:
    - infrastructure changes reach prod first;
    - migrations meet Neon first in prod;
    - there is no automated end-to-end test on real infrastructure, because prod never loads the test-key verifier ([ADR 0007](0007-rest-and-openapi-checked-against-every-supported-app.md));
    - the rebuild drill needs a temporary account each time.
- **A branch per environment** (merge to `staging` deploys staging, merge `staging` into `main` deploys prod).
  - Pros: the default subject already differs per branch; unmerged work can be tried on real infrastructure.
  - Cons:
    - promotion is a merge: either a manual step in the release, or a bot. A bot needs a long-lived token, because pushes made with `GITHUB_TOKEN` don't start workflows;
    - a merge commit means prod may run a commit staging never tested;
    - the two branches drift apart.
- **One trunk, with the subject customized to include `job_workflow_ref`.**
  - Pros: no tags; staging and prod are told apart by workflow file.
  - Cons:
    - it rests on `PUT /repos/{owner}/{repo}/actions/oidc/customization/sub`. GitHub's documents state no plan limit for it, but don't confirm it for a repository owned by a personal account;
    - the fallback is GitHub Pro.
- **One trunk, prod promoted by a release tag** (chosen).
  - Pros:
    - only documented default subjects;
    - no long-lived token;
    - the same commit and artifact from staging to prod;
    - rollback reuses release tags.
  - Cons:
    - three workflows instead of one;
    - on Free, tags can't be protected, so anyone who can push (the developer) can create a `release-*` tag. The verify job below limits what such a tag can deploy.

## The flow

**Workflows**

| Workflow | Trigger | Jobs |
|---|---|---|
| `release.yml` | push to `main` | `build` → `deploy-staging` → `promote` |
| `deploy-prod.yml` | `workflow_dispatch` on a `release-*` tag | `verify` → `deploy` |
| `rollback-prod.yml` | `workflow_dispatch` on the live release's tag, input `target` | `rollback` |

- `deploy-prod.yml` and `rollback-prod.yml` share the concurrency group `prod`, so they never overlap.
- A release starts only when CI on that exact commit is green (Q5).

**Permissions and roles**

| Job | `id-token` | GitHub permissions | AWS role |
|---|---|---|---|
| Pull request checks | none | read | none |
| `build` | none | read; upload artifact | none |
| `deploy-staging` | write | read | `staging-deploy`, trusting `ref:refs/heads/main` |
| `promote` | none | `contents: write` (create the tag), `actions: write` (dispatch); runs no repository code | none |
| `verify` | none | read | none |
| `deploy` | write | read | `prod-deploy`, trusting `ref:refs/tags/release-*` |
| `rollback` | write | read | `prod-rollback`, trusting `ref:refs/tags/release-*` |

- **Who is refused the prod roles:**
  - a pull request job (subject `pull_request`);
  - the staging job (subject `ref:refs/heads/main`).
- Each role's trust also names this repository by its owner and repository IDs, the immutable subject format for repositories created after 15 July 2026.
- **Proven once at set-up:** a pull request job and the staging job each try to assume `prod-deploy` and `prod-rollback`, and AWS must refuse.
- **What each role can do:**
  - `prod-rollback` can only read the release records, write the live pointer, read Lambda versions and update the two `live` aliases. It can't read the migrator's secret, run Terraform or touch any other infrastructure.
  - Both prod roles trust release tags. The rollback workflow asks only for the narrow role, so a mistake in it can't run Terraform. This is a limit we set ourselves; AWS doesn't enforce it.
- **Why `promote` dispatches:** GitHub doesn't start workflows from events made with `GITHUB_TOKEN`, except `workflow_dispatch` and `repository_dispatch`. So `promote` creates the tag and then dispatches `deploy-prod.yml` on it, with no extra secret.

**Steps in each deploy job (Q15)**

- **`deploy-staging`:**
  1. download the artifact and check its checksum;
  2. `terraform apply`;
  3. migrate;
  4. publish versions and check their `CodeSha256`;
  5. CodeDeploy, all at once, with a `BeforeAllowTraffic` check of the new version;
  6. the flow test;
  7. the judgments' measurement ([ADR 0011](0011-judgments-measured-on-our-own-labelled-sets.md)). A release that changes a judgment's version and does worse stops here, before prod.
- **`deploy` in prod** (after `verify`):
  1. copy the ZIP into prod's artifact bucket;
  2. `terraform apply`, failing on a plan that deletes or replaces protected resources;
  3. migrate (expand only);
  4. publish versions and check their `CodeSha256`;
  5. CodeDeploy, all at once: `BeforeAllowTraffic` checks the new version deeply (Postgres as each role, Parameter Store, a presigned link, a queue send), then `AfterAllowTraffic`;
  6. a 10-minute bake with alarms on 5xx answers, function errors and any DLQ message, with automatic rollback;
  7. the healthy record;
  8. `ship-app` ([ADR 0017](0017-app-delivered-through-eas-before-the-stores.md)).
- **Order:** infrastructure, then schema, then code, because the new code may use what the first two add. Everything they add is expand-only, so the code still live is unaffected.

## Worked example: `release-42` to prod, then back to `release-41`

The values are illustrative.

**1. The right artifact**

```
merge of commit 9f3c2ab into main -> release.yml, run_id 12873450123, attempt 1

build           builds backend.zip (one ZIP for api and jobs)
                sha256 = 5d1e...a9, printed as a job output
                uploads the artifact "backend-9f3c2ab" (kept 7 days) -> artifact_id 2301987654

deploy-staging  downloads artifact 2301987654 from this same run; recomputes sha256: must be 5d1e...a9
                deploys and publishes versions; Lambda's CodeSha256 for each version must match 5d1e...a9
                runs the flow test; output: staging_code_sha256 = 5d1e...a9

promote         creates the ANNOTATED tag release-42 on 9f3c2ab, whose message is the release record:
                  release: 42
                  commit: 9f3c2ab...
                  run_id: 12873450123   run_attempt: 1
                  staging_job: deploy-staging
                  artifact_id: 2301987654   artifact_name: backend-9f3c2ab
                  sha256: 5d1e...a9   staging_code_sha256: 5d1e...a9
                dispatches deploy-prod.yml on the ref release-42
```

- The release record lives in the annotated tag, so the tag itself says which artifact and checksum it promotes.
- **Prod uses the same ZIP staging tested:**
  1. Prod downloads artifact `2301987654` by its id.
  2. It recomputes the SHA-256 of `backend.zip`. A missing or expired artifact, or a checksum that differs from the record, stops the deployment.
  3. After publishing new versions of `api` and `jobs`, it compares Lambda's `CodeSha256` (base64 of the same SHA-256) with the record, and stops before any traffic moves if they differ.
- The build, staging and prod therefore all carry one checksum, and Lambda confirms it on both sides.
- Artifacts count against the account's GitHub storage, so they are kept 7 days. Prod copies the ZIP into its own artifact bucket, keyed by its SHA-256, for Terraform and for later redeploys.

**2. Proof that staging passed**

"Staging passed" is not a mark anyone writes. It is GitHub's own record of the run and its jobs, read through the API. No job can change its own conclusion. The `verify` job holds no `id-token` and runs before any prod role is requested:

```
verify (ref = release-42)
 1. read the tag release-42: it is an annotated tag, and the commit it points to equals record.commit (9f3c2ab)
 2. GET run 12873450123: path .github/workflows/release.yml, event push, head_branch main,
    head_sha 9f3c2ab, run_attempt 1
 3. GET the run's jobs: the job "deploy-staging" has conclusion success
 4. GET artifact 2301987654: it belongs to workflow run 12873450123, its head_sha is 9f3c2ab, it hasn't expired
 5. download the ZIP: its SHA-256 is 5d1e...a9
 -> any mismatch stops the workflow; no job asks for a prod role
deploy (needs: verify; id-token: write) -> only now asks for prod-deploy
                                           (subject ...:ref:refs/tags/release-42)
```

- Step 2 stops a run from a pull request or another branch from counting as staging.
- Steps 1 and 4 tie the tag, the commit and the artifact together.
- Residual: someone who can push to `main` (the developer) could in principle stage a fake run. The trust boundary stays the developer's GitHub account.

**3. Recording versions, and rolling back**

`deploy` runs the prod steps:
1. `terraform apply`;
2. migrate (expand only);
3. publish versions;
4. CodeDeploy, all at once, with its traffic hooks;
5. a 10-minute bake with alarms.

Only when the bake passes does it write to prod's Parameter Store:

```
/closet/prod/releases/release-42 = { api: 57, jobs: 57, commit: 9f3c2ab..., sha256: 5d1e...a9,
                                     previous: release-41, deployed_at: ..., status: healthy }
/closet/prod/live                = release-42
```

- Each Lambda version's description reads `release-42 9f3c2ab`, for a reader in the console.
- `previous` is the release that was live in prod when this one went live, not necessarily tag N−1.
- If CodeDeploy rolls back on its own during the bake, no healthy record is written and `live` stays `release-41`.
- Parameter Store keeps the history of `/closet/prod/live` (up to 100 values), a log of what ran in prod and when.
- Terraform ignores the version an alias points to (`ignore_changes`), so the next apply never pulls an alias back.

Two days later a bug is found, and the developer rolls back:

```
rollback-prod.yml (dispatched on release-42, input target = release-41)
 concurrency "prod": waits; never runs alongside deploy-prod
 asks for prod-rollback
 1. live = release-42; its record's previous = release-41; target must equal it
 2. read /closet/prod/releases/release-41 = { api: 56, jobs: 56, sha256: 8a77..., status: healthy }
 3. version 56 of api and jobs exists and its CodeSha256 is 8a77...; no CodeDeploy deployment is running
 4. update-alias live -> 56 (api), 56 (jobs)                      <- seconds
 5. health check; write live = release-41; mark release-42 status: rolled_back
```

- No Terraform, no migration, no artifact download. It takes about 1–3 minutes, mostly the runner starting.
- The next release records `previous: release-41`, because `release-41` is what is live when it goes out.

## What an alias-only rollback covers (Q17, accepted by the user, 2026-12-10)

1. **It restores what a Lambda version holds:** code, environment variables, memory, timeout. It does not restore IAM, queues, API Gateway, Scheduler, Parameter Store values, the schema or data.
2. **Infrastructure follows expand-then-contract too.**
   - Release N's infrastructure must work with release N−1's code: queues and permissions are only added, and removing or renaming comes in a later release.
   - Staging catches an infrastructure change that breaks things.
   - One that still reaches prod is fixed by a revert commit through the whole pipeline (about 30 minutes or more), outside the 15-minute promise.
   - The 15-minute undo (HANDOFF §9) covers code.
3. **Rollback goes only to the healthy release just before the live one.** Further back, a contract step may already have run, so the fix goes forward.

This replaces Q3's first answer, in which undo also re-applied the previous release's infrastructure. The user asked to keep rollback apart from Terraform and migrations.

## Consequences

- **Invariants every release keeps:**
  - It works with the previous release in both directions: schema, queue messages and configuration keys follow expand-then-contract, and app bundles are covered by [ADR 0007](0007-rest-and-openapi-checked-against-every-supported-app.md).
  - A contract step ships at least two releases after its expand.
- **Tests and drills:**
  - the OIDC refusals above, at set-up;
  - `verify` stopping on a missing artifact, a changed checksum, a run from another branch, and a failed `deploy-staging`;
  - a rollback drill on prod before the first user starts, timed against 15 minutes.
- **[ADR 0007](0007-rest-and-openapi-checked-against-every-supported-app.md) is amended:** staging loads the test-key verifier with a staging-only key, so the flow test runs on real infrastructure. A check proves that prod's configuration never loads it.
- **Runbooks:** rolling back, and what to do when `verify` stops a release.
- **Revisit when:**
  - the repository becomes public, or the account moves to GitHub Pro: Environments would allow `environment:` subjects and protected tags;
  - a second developer joins: protected branches and tags matter then.
