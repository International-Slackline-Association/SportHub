![](/sport-hub/public/favicon.ico)

[![](https://dcbadge.limes.pink/api/server/ugeS27zcuD)](https://discord.gg/ugeS27zcuD)

# ISA SportHub

Next.js application for sports management, athlete profiles, and competition rankings — built for the International Slackline Association.

## Tech Stack

- **Framework**: Next.js 15.5 · App Router · Turbopack
- **Runtime**: React 19 · TypeScript 5
- **Styling**: Tailwind CSS 4.0
- **Database**: AWS DynamoDB (local Docker + remote AWS)
- **Auth**: NextAuth v5 + AWS Cognito
- **Hosting**: AWS Amplify
- **Package Manager**: pnpm — run all commands from `sport-hub/`

## Quick Start

```bash
cd sport-hub
pnpm install
pnpm db:local && pnpm db:setup && pnpm db:seed
pnpm test:local
# → http://localhost:3000
```

Prefer real dev data over the synthetic seed? Pull the AWS dev tables down into
your local DynamoDB instead of `pnpm db:seed`:

```bash
pnpm db:local        # start local DynamoDB
pnpm copy:sporthub-from-aws   # copy sporthub-users-dev / sporthub-events-dev → local (needs AWS creds)
```

## Project Structure

```
SportHub/
├── sport-hub/          # Next.js application (src/, scripts/, public/)
├── docs/               # Architecture, API reference, setup guides
│   └── README.md       # ← start here for everything beyond quick start
└── AGENTS.md           # Rules for AI coding agents (CLAUDE.md imports it)
```

## Documentation

Everything else — architecture, database schema, auth, deployment, AI tooling, new machine setup — is in **[`docs/`](docs/README.md)**.
