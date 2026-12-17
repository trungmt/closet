# Closet

A web app that suggests what to wear using clothes uploaded from your closet.

> [!NOTE]
> **Early development.** The design is finished and the code is just starting, so there is nothing to run yet. Closet is built first for one user, a member of the developer's family, and isn't open to the public yet.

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

There is nothing to run yet. The first runnable version, an empty backend and web app checked by CI, is the next piece of work. This section will then hold the commands.

To work on the project you will need:

- Git, and the GitHub CLI (`gh`) 2.94 or later;
- Docker, with Compose v2;
- Node.js and pnpm, at versions pinned when the code starts;
- a free LocalStack account, with its auth token in `~/.config/closet/localstack.env`;
- for Google sign-in, an OAuth client in a Google Cloud project used only for development;
- Claude Code or Codex, if you work with the AI agents.

The one-time setup, step by step, is in [`docs/runbooks/start-the-build.md`](docs/runbooks/start-the-build.md).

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