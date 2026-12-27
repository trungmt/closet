# Closet

A web app that suggests what to wear using clothes uploaded from your closet.

> [!NOTE]
> **Early development.** The code has just started: the web app shows the backend's liveness reply, and nothing more yet. Closet is built first for one user, a member of the developer's family, and isn't open to the public yet.

## How it's built

The planned shape. [`DESIGN.md`](DESIGN.md) has the details and the reasons.

```mermaid
flowchart LR
  phone["Phone browser<br/>React + Vite web app"] -->|"/api"| api["api<br/>NestJS"]
  phone -->|photo upload| s3[("S3<br/>photos")]
  phone -.->|sign in| google["Google"]
  api --> pg[("Postgres")]
  api --> sqs[["SQS<br/>job queue"]]
  sqs --> worker["worker<br/>NestJS"]
  worker --> bedrock["Amazon Bedrock<br/>reads photos"]
  worker --> pg
```

| Part | Technology |
| --- | --- |
| Web app | React, TypeScript and Vite. Opened from a link in the phone's browser, with nothing to install. |
| Backend | One NestJS app split into modules, run as two processes: `api` serves requests, `worker` runs background jobs. |
| Database | PostgreSQL with Drizzle (Neon in production). |
| Photos and jobs | Amazon S3 and Amazon SQS. |
| Reading photos | Amazon Bedrock. |
| Sign-in | Google, through Better Auth. |
| Local development | Docker Compose, with Postgres and LocalStack standing in for S3 and SQS. |
| Hosting | AWS in Singapore, on one EC2 instance. |

## Getting started

To work on the project you will need:

- Git, and the GitHub CLI (`gh`) 2.94 or later;
- Docker, with Compose v2;
- Node.js at the version in [`.nvmrc`](.nvmrc), through [nvm](https://github.com/nvm-sh/nvm) or any tool that reads that file;
- pnpm, any version: it switches itself to the one pinned in `package.json`'s `packageManager`;
- a free LocalStack account, with its auth token in `~/.config/closet/localstack.env`;
- for Google sign-in, an OAuth client in a Google Cloud project used only for development;
- Claude Code or Codex, if you work with the AI agents.

The one-time setup, step by step, is in [`docs/runbooks/start-the-build.md`](docs/runbooks/start-the-build.md).

## Commands

Run them from the repository's root.

**Install and run both apps:**

```sh
nvm install          # installs and switches to the Node version in .nvmrc
npm install -g pnpm  # once per Node version; skip if pnpm is already there
pnpm install
pnpm dev             # the backend and the web app together, until Ctrl+C
```

`pnpm dev` starts:

- the backend on `http://127.0.0.1:3000`, reachable from this computer only;
- the web app on port 5173, which sends `/api` to the backend. Open `http://localhost:5173` here, or, on a phone on the same Wi-Fi, the `Network` address Vite prints.

They read these variables from the environment, all optional:

| Variable | Read by | Default |
| --- | --- | --- |
| `PORT`, `HOST` | the backend | `3000`, `127.0.0.1` |
| `API_ORIGIN` | the web app's dev server, where it sends `/api` | `http://127.0.0.1:3000` |

**Check the code:**

| Command | Does |
| --- | --- |
| `pnpm test` | runs every workspace's tests |
| `pnpm typecheck` | typechecks every workspace |
| `pnpm lint` | lints every workspace; a warning fails it |
| `pnpm build:web` | builds the web app with Vite, which resolves imports and settings the typecheck doesn't read |
| `pnpm format` | formats the code with Prettier (`pnpm format:check` only checks) |
| `pnpm check:spec` | runs `pnpm generate`, then fails if the OpenAPI spec or the client differs from the commit |
| `pnpm check:secrets` | scans this branch's commits not yet on `origin/main` for secrets with gitleaks, in Docker; a finding shows with the secret redacted |
| `pnpm affected <script>` | runs a workspace script, such as `test`, only in the workspaces changed since `origin/main` and those that depend on them, as CI does on a pull request |

**After changing the API:** `pnpm generate` writes the OpenAPI spec from the backend's code (`apps/backend/openapi.json`), then the client from the spec (`packages/api-client/src/schema.ts`). Commit both with the change.

## Finding your way around

| Read | To learn |
| --- | --- |
| [`HANDOFF.md`](HANDOFF.md) | What the product must do, and why |
| [`GLOSSARY.md`](GLOSSARY.md) | What each product term means |
| [`DESIGN.md`](DESIGN.md) | The architecture: the parts, the modules and the rules they keep |
| [`docs/adr/`](docs/adr/) | Each significant decision, with the options weighed |
| [`PLAN.md`](PLAN.md) | The roadmap, milestone by milestone |
| [`docs/runbooks/`](docs/runbooks/) | One-time setup and operations, step by step |
| [`AGENTS.md`](AGENTS.md) | Instructions for the AI coding agents |

## How work happens

Work is tracked in GitHub Issues. Each issue is one small, complete behaviour, built on its own branch with its tests, and merged through a pull request that the developer reviews. The AI agents follow [`AGENTS.md`](AGENTS.md).