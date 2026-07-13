# Metal Frame MES — Production Monitoring System

A production monitoring system for a Metal Frame Manufacturing Department. Built for factory-floor use: Admins configure the plant structure and rules, Managers log hourly production against a target that automatically redistributes itself as the day progresses.

No database — every piece of state lives in flat CSV files under `/data`, accessed through a repository layer (`lib/csv/`) that's designed to be swapped for PostgreSQL later without touching the UI or business logic.

See [`PLAN.md`](./PLAN.md) for the full architecture spec (24 sections) and [`plan_2.md`](./plan_2.md) for a condensed version.

## Tech Stack

- **Next.js 16** (App Router, Turbopack)
- **TypeScript**, **Tailwind CSS v4**
- **Recharts** for charts
- **CSV** as the sole persistence layer (via `papaparse`)
- Simple local login (no external auth provider) — scrypt-hashed passwords, signed cookie session

## Getting Started

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` — it redirects to `/login` automatically.

### Demo accounts

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Manager | `manager` | `manager123` |

Other useful scripts:

```bash
npm run build      # production build
npm run typecheck  # tsc --noEmit
npm start          # run a production build
```

## What's Implemented

- **Admin**: create/rename/deactivate Stations and Substations; create custom Dynamic Fields and assign them to stations/substations; configure Working Hours, Breaks (lunch/tea/etc.), the Target Update Window, and the default redistribution strategy.
- **Manager**: pick a station or substation, set the day's target, enter hourly actuals and manpower, and watch the hourly target grid automatically redistribute the remaining target across remaining working hours (break hours excluded).
- **Dashboards**: factory-wide ranking table and a per-station dashboard with Target-vs-Actual and Achievement-Trend charts (Recharts).
- **Data integrity**: atomic CSV writes (temp file + rename), per-file write locking, duplicate/negative-value validation with friendly inline errors, and an append-only audit log (`data/audit_log.csv`).

### Known scope cuts (vs. the full plan in `PLAN.md`)

- Only the **Even** redistribution strategy is wired up. Weighted/Capacity and Carry-Forward-with-Cap have schema support (`automatic_mode` column) but no engine logic yet.
- No CSV export button, no backup/restore UI, no report views beyond the two dashboards.
- No favicon.

## Project Structure

```
app/                     Routes (App Router)
  admin/                 Station/substation/field/settings config (admin-only)
  manager/               Station picker + hourly entry screen
  dashboard/             Factory + per-station dashboards
  login/                 Login page
  actions.ts             Shared login/logout server actions
components/
  ui/                    Shared UI kit (Button, Card, Input, Table, Badge, StatCard, ...)
  charts/                Recharts wrappers
  nav/                   App shell (sidebar/header)
lib/
  types.ts               Domain types (mirrors the CSV schema)
  auth.ts                Session cookies, password hashing
  utils.ts               cn(), id generation, date/time helpers
  csv/                   One repository module per entity (stations, targets, actuals, ...)
  services/
    hourGrid.ts           Builds the day's hour-slot grid, excluding breaks
    redistribution.ts      The target redistribution engine
data/                    CSV files — the database
proxy.ts                 Route protection (Next.js 16's replacement for middleware.ts)
```

## Notes

- `proxy.ts` is Next.js 16's renamed `middleware.ts` convention — it always runs on the Node.js runtime and gates `/admin`, `/manager`, `/dashboard`, and `/login`.
- If `npm install` fails with cache permission errors, your global `~/.npm` cache likely has root-owned files from a past `sudo npm install`. Fix with `sudo chown -R $(whoami) ~/.npm`.
