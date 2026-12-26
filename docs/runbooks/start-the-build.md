# Start the build

Every step from the finished design to milestone 1's first ticket, in order. It is "Before 1" in [`PLAN.md`](../../PLAN.md), estimated at 4 / 7 / 14 hours. While the start-of-build line sits at the top of [`AGENTS.md`](../../AGENTS.md), the agent walks the user through this runbook one step at a time and confirms each step's check before the next.

Sources: Write the hand-off (its notes of 2026-12-10 and 2026-12-14), How agents and documents work during the build (point 3, and Open at implementation entries 1–2), [ADR 0019](../adr/0019-a-responsive-web-app-in-react-and-vite.md) and [ADR 0021](../adr/0021-local-environment-on-localstack.md).

- **AWS comes later.** The Organization, a dev account with Bedrock's retention set to `none`, SSO and a budget are set up at milestone 6, where Bedrock is first needed (`PLAN.md`).
- **No Android tools** are needed: the app is a web app (ADR 0019).
- **The console steps** (Google Cloud, LocalStack) are the developer's own. They may become an interactive wizard through Matt Pocock's `wizard` skill.

## Prerequisites on the computer

A fresh clone comes up with the commands in the repository and these prerequisites (ADR 0021):

- git;
- Docker, with Compose v2 (`docker compose up --wait`);
- the GitHub CLI, `gh`, at 2.94 or later, which has sub-issues;
- Claude Code and Codex;
- a LocalStack personal auth token in `~/.config/closet/localstack.env` (step 3);
- Node and the package manager, at the versions milestone 1 chooses (DESIGN.md's open entries: Node's version, and the repository's layout).

## 1. The GitHub repository

1. Make this folder a git repository, with `main` as the default branch. Everything in it is committed. Its `.gitignore` keeps secrets out: `.env*`, `client_secret*.json` and `.claude/settings.local.json`. The design phase's history (its tickets, research and screenshots) stays outside the repository, in the developer's design folder.
2. Push it to a new private repository on GitHub. It was made public on purpose so the mentor can follow the build, and turns private again when that ends (the user, 2026-12-25). No choice rests on it being public; what changes then is listed under its settings below.
3. Install `gh` and sign in.
4. Install Matt Pocock's skills plugin for Claude Code and for Codex.

**Check:**
- `gh repo view --json visibility -q .visibility` prints `PRIVATE`, or `PUBLIC` while the mentorship lasts.
- `git check-ignore .env client_secret.json` prints both names.
- `gh --version` shows 2.94 or later, and `gh auth status` shows the developer signed in.
- Both tools list the `setup-matt-pocock-skills` skill.

### Its settings, once CI exists (#5)

Each is set by hand in the repository's **Settings** (the user, 2026-12-26; the reasons are in [`platform.md`](../design/platform.md), Choices):

- **Advanced Security:** Dependabot alerts, then Dependabot malware alerts and Dependabot security updates, with Grouped security updates left off. Secret Protection, then push protection.
- **General → Features → Pull requests:** kept on, with pull requests created by **Collaborators only**.
- **Actions → General:** require actions to be pinned to a full-length commit SHA; require approval for fork pull request workflows from all external contributors.
- **Rules → Rulesets → New branch ruleset:** named `main`, enforcement Active, an empty bypass list, targeting the default branch; restrict deletions, block force pushes, require a pull request with 0 approvals, require the status check `CI gate` (from GitHub Actions) without requiring the branch to be up to date.
- **When the repository turns private:** secret scanning and push protection switch off unless GitHub Secret Protection is paid for, and gitleaks in CI stays the only secret scan. CI's minutes count against the plan's (`testing.md`, CI's time and minutes).

**Check:**
- `gh api repos/{owner}/{repo} --jq '.security_and_analysis, .pull_request_creation_policy'` shows secret scanning, push protection and Dependabot security updates `enabled`, and `collaborators_only`.
- `gh api repos/{owner}/{repo}/actions/permissions --jq .sha_pinning_required` prints `true`, and `gh api repos/{owner}/{repo}/actions/permissions/fork-pr-contributor-approval --jq .approval_policy` prints `all_external_contributors`.
- `gh api repos/{owner}/{repo}/rulesets --jq '.[] | .name + ": " + .enforcement'` prints `main: active`, and a pull request shows `CI gate` as required.

## 2. Google Cloud: the development project and its Web client

1. Create a Google Cloud project used only for development (ADR 0021).
2. Set up its OAuth consent (Google Auth Platform): an External app in testing, with the developer's Google account as a test user, and only the `openid` and `email` scopes. Identity keeps only the email and the `sub` ([ADR 0005](../adr/0005-sign-in-with-better-auth-and-native-id-tokens.md)).
3. Create one OAuth client of the Web application type. No Android client is needed (ADR 0019). Its authorized JavaScript origin is the Vite dev server on `localhost`. The phone's HTTPS origin is added at milestone 2 (ADR 0019, Open at implementation entry 1).
4. Keep the client ID for the configuration milestone 2 sets up. If a client secret is downloaded, it stays outside the repository.

**Check:**
- The project's Clients page lists exactly one client, a Web application, with the `localhost` origin.
- Its Audience page shows the app in testing, with the developer as a test user.

## 3. LocalStack: an account and two auth tokens

1. Create a LocalStack account on the free Hobby plan (ADR 0021, the user's choice of 2026-12-14). The Hobby plan forbids commercial use: revisit before the app earns money.
2. Copy the Personal Auth Token from the console's Auth Tokens page, for the developer's computer. The pinned LocalStack image quits without it.
3. Keep it in `~/.config/closet/localstack.env`, as the one line `LOCALSTACK_AUTH_TOKEN=ls-…`, with no `export` and no quotes. The folder is at mode 700 and the file at 600.
   - **Not in the shell's profile** (the user, 2026-12-17): every process an interactive shell starts would inherit it (npm scripts, other projects, coding agents, other CLI tools), and only LocalStack needs it. Only the LocalStack service receives it ([`platform.md`](../design/platform.md)).
   - The developer writes the file with an editor. Agents never open, print or edit it.
4. Create a CI auth token, and store it as a GitHub Actions secret of this repository. In the repository's folder, `gh secret set LOCALSTACK_AUTH_TOKEN` asks for it with hidden input.

**Check** (each prints a verdict, never the token):
- `stat -c '%a %n' ~/.config/closet ~/.config/closet/localstack.env` shows `700` and `600`.
- In a new shell, `test -z "${LOCALSTACK_AUTH_TOKEN-}" && echo absent` prints `absent`: no shell inherits it.
- `gh secret list` shows `LOCALSTACK_AUTH_TOKEN`.
- `git status` shows no file holding a token.
- The personal token activates a license: one run of the pinned image with `--env-file ~/.config/closet/localstack.env` logs the license as activated, and `/_localstack/health` answers. The CI token is proved when LocalStack joins Compose and CI at milestone 3's start (`platform.md`).

## 4. The README

Write `README.md` at the root, for someone with a fresh clone (How agents and documents work during the build, point 1; ADR 0021). It holds:

- what Closet is, in a few lines, with a link to `HANDOFF.md`;
- the prerequisites, pointing to this runbook's list;
- where agents start: `AGENTS.md`;
- a place for the commands that bring the local environment up, which milestone 1 fills in.

**Check:** `README.md` exists at the root, and each of its links opens.

## 5. `/setup-matt-pocock-skills`

This comes after the console steps, just before milestone 1 is cut, because it creates `docs/agents/issue-tracker.md` and so turns the start-of-build line off (the user, 2026-12-14). Go straight on to step 6. If a new session starts in between, point it at step 6 of this runbook.

Run it once in the repository, with these answers (How agents and documents work during the build, point 3):

- **Issue tracker:** GitHub Issues.
- **Triage labels:** the five defaults, which the setup creates: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`.
- **Domain docs:** single-context: `GLOSSARY.md` and `docs/adr/`.
- **Where its `## Agent skills` block goes:** into `AGENTS.md`, at the marker at its end. The setup picks `CLAUDE.md` whenever that file exists, and Codex never reads `CLAUDE.md`, so edit its draft before it writes.

Then create the `reopen` label, which a reopen issue carries (`AGENTS.md`): `gh label create reopen`.

**Check:**
- `docs/agents/issue-tracker.md`, `docs/agents/domain.md` and `docs/agents/triage-labels.md` exist.
- `gh label list` shows the five triage labels and `reopen`.
- `AGENTS.md` holds the `## Agent skills` block, and `CLAUDE.md` still holds only `@AGENTS.md`.

## 6. Milestone 1 cut into tickets

Follow `AGENTS.md`'s steps for a milestone's start, for "1. Project skeleton":

1. Write `docs/design/app.md`, `docs/design/platform.md` and `docs/design/testing.md`. Take their sections of `docs/design/carried-over.md` into them and delete those sections there, and move their entries out of `DESIGN.md`'s index into them.
2. Go through milestone 1's "Open at implementation" entries with the user, and record each answer.
3. Open a parent issue that links `PLAN.md`'s milestone 1 section.
4. Run `/to-tickets`. The developer approves the list.

**Check:**
- `gh issue view <parent>` lists the tickets as sub-issues, with a blocking edge wherever one ticket needs another.
- The three design documents exist, and every milestone 1 entry is answered and recorded in them.

## 7. Last: delete the start-of-build line

Delete the start-of-build line at the top of `AGENTS.md`. It stopped firing at step 5; this removes it.

**Check:** `AGENTS.md` starts with its title, `# Agents`.
