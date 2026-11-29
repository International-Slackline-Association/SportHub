# Prototype: rankings-dark-mode

> Throwaway prototype. Do not merge. Branch: `prototype/rankings-dark-mode`

## Goal
Can the Rankings page (Men, Speed Highline) switch to Onsight's dark theme and stay readable, and where does it break?

Audience: just the author, trying out the process.

## Out of scope
Auth, real APIs, persistence, analytics, tests, hero photo, featured athletes, and the empty, loading and error states (skipped to save tokens).

## Status
One slice built. First answer: yes. Setting `data-theme="dark"` is enough for the header, filters, table, pagination and footer at 1280px and 360px, with no color overrides.
Judged by eye on screenshots; contrast was not measured. Open dropdowns, phone filters drawer and light mode were not checked.

## How to run
From `sport-hub/`: `AUTH_SECRET=dummy npx next dev --turbopack`, then open `/prototypes/rankings-dark-mode`.

## Where to look
| View | URL |
|---|---|
| Dark | `/prototypes/rankings-dark-mode` |
| Light, to compare | `/prototypes/rankings-dark-mode?theme=light` |

## Real vs. faked
| Real | Faked |
|---|---|
| Onsight theme, shared PageLayout, Table, dropdowns, CountryFlag | Athletes and points (`mocks.ts`); season filter has one option |

Edits outside this folder: none.

## Reusable
- Onsight's dark theme works on the shared components as they are.

## Throwaway
- Columns are a simplified copy of `RankingsTable`.
- Theme is forced per page from an effect; a real version needs a site-wide setting without a light flash.

## Decisions
| Date | Decision | Why | Who |
|---|---|---|---|
| 2026-11-29 | One minimal slice, no extra states | Keep token use low | Roberto |

## Open questions
- [ ] "Czechia" shows a "?" flag. Does real data use that spelling?
- [ ] Should dark mode follow the device (`data-theme="system"`) or be a toggle?
