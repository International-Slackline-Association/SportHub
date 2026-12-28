# AGENTS.md: ISA SportHub

Instructions for AI coding agents working in this repo. SportHub is the International Slackline Association's app for events, rankings, athlete profiles and world records: Next.js (App Router), React 19, TypeScript, DynamoDB, NextAuth with AWS Cognito, hosted on AWS Amplify. Merging to `main` deploys to slacklinesport.org.

## Layout

| Path | What's there |
| --- | --- |
| `sport-hub/` | The app. **Run every command from here**, not from the repo root |
| `sport-hub/src/app/` | Pages, API routes and server actions |
| `sport-hub/src/ui/` | Shared UI components |
| `sport-hub/src/lib/` | Data access, auth and services; tests in `src/lib/__tests__/`, data migrations in `src/lib/migrations/` |
| `sport-hub/src/utils/`, `sport-hub/src/types/` | Helpers and types |
| `docs/` | Architecture, database, auth and deployment docs ([index](docs/README.md)) |

Import aliases: `@ui/*`, `@utils/*`, `@types/*`, `@mocks/*` and `@lib/*` map to the folders under `src/`.

## Check your work

From `sport-hub/`, before every commit:

```bash
pnpm install         # first time only
npx tsc --noEmit     # types
pnpm lint            # no warnings
pnpm test            # unit tests, no database needed
```

CI also runs `pnpm build` and `pnpm check:cache-safety`, which needs a finished build.

To run the app with local data (needs Docker): `pnpm db:local && pnpm db:setup && pnpm db:seed`, then `pnpm test:local`. Details are in [docs/db-setup.md](docs/db-setup.md).

## Production data: never touch it on your own

Some scripts write to the live AWS tables, and most don't ask for confirmation. Don't run these unless the person asked for that exact command and target:

- any script with `:aws:` in its name that ends in `:execute`, and `pnpm db:setup:aws`
- `pnpm sync:all`, and `pnpm sync:recreate`, which **deletes** the remote tables and builds them again
- any script or `tsx` command that loads `.env.production` or `.env.stage`
- files in `src/lib/migrations/` run directly without `DYNAMODB_LOCAL=true`. Without it they connect to AWS, and table names end in `-prod` unless `DEV=true`

Never read, print or commit `.env*` files. For local work use the scripts without `aws` in the name. The AWS setup is described in [sport-hub/CLAUDE.md](sport-hub/CLAUDE.md).

## Branches, commits and PRs

- Never push to `main`. Branch from it, and open one small pull request per issue. If your work needs a pull request that is still open, branch from that one, set it as the base and say so.
- Branch names: `<name>/isa-123-short-title` for people. Agents keep the branch their tool gives them, such as `claude/…`.
- Commit messages and PR titles say what changes, with the Linear key at the end: `Close the user menu on Escape (ISA-101)`. A prefix such as `fix(events):` is fine too.
- Fill in the [pull request template](.github/pull_request_template.md). UI changes need before and after screenshots.
- The repo is public. Leave secrets, personal data and links to private AI sessions out of commits and pull requests.
- Agents don't merge or approve pull requests. A person does.

## Hard rules

- New pages use `PageLayout` from `@ui/PageLayout`. Page width and padding come from the root layout, so don't add your own.
- No table scans in hot paths. Use composite keys or GSI lookups ([query patterns](docs/schema/query-patterns.md)).
- No response that a shared cache can store may set a cookie. Keep the auth middleware off public pages (see the matcher in `src/middleware.ts`).
- After production data changes, someone has to run `pnpm revalidate:all`. Say so when your change needs it.

## Forms

- The form's Yup `validationSchema` is the single source of validation rules. Don't add a hand-written validator next to it. Server actions validate with the same schema, e.g. `schema.validate(values, { abortEarly: false })`.
- Existing duplicates are tech debt to remove, not a pattern to extend: `validateForSubmit` in `src/lib/records-claims.ts` duplicates `src/app/world_records/claim/schemas.ts` and should be replaced by the schema. Until then, a new rule must go into both.
- One Formik form per kind, each with its own fields component and its own Yup schema. Reuse `@ui/Form` and `@ui/UserAutocomplete` instead of recreating inputs.
- A condition with more than one assertion gets a named variable, e.g. `isClaimEditable`.

## Design system: Onsight

The UI uses **Onsight**, the ISA design system, from the npm package `@slacklineinternational/onsight`.

- Before UI work, read `sport-hub/node_modules/@slacklineinternational/onsight/AGENTS.md`. It links to the docs for each component, and they match the installed version.
- Use Onsight's components (React components or `isa-*` classes) before writing your own.
- Colors come from semantic tokens only: `var(--isa-color-<role>)`, or the Tailwind classes built from them, such as `text-muted` and `bg-subtle`. No hex, `rgb()` or named colors, and no palette tokens such as `--isa-color-green-700`. Tailwind's default colors (`text-gray-500`) don't exist here.
- Spacing, radius and font sizes use `--isa-space-*`, `--isa-radius-*` and `--isa-font-size-*`. Type sizes are fixed, not fluid.
- Badges are `soft` or `outline`, never `solid`.
- If no token or component fits, say so instead of inventing a value.
- Before you finish, run `npx onsight-audit src` and add no new errors (some existing ones are still open). Check the page at 360px wide.
