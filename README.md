# Singapore Baseball task tracker

Internal task tracker for men's baseball in Singapore (U10, U12, U15, U18, U23, Men's, grassroots, local, overseas, meetings). Staff add, update and remove tasks and add steps at creation or later. No login yet (internal use only).

Stack: Next.js 16, React 19, Postgres (Supabase recommended) through `pg`. No other services.

## Run locally (demo mode, no database)

```
npm install
npm run dev
```

Open http://localhost:3000. With no `DATABASE_URL` the app saves to `data/dev-db.json` and shows a yellow demo banner. Delete that file to reset.

## Use a database

1. Create a Postgres database (see `SETUP-GUIDE.md`, written for non-technical use).
2. Run `db/schema.sql`, then `db/seed.sql`.
3. Copy `.env.example` to `.env.local` and set `DATABASE_URL` (Supabase transaction pooler string).

## Routes and API (stable, for the later CoachOS integration)

Pages: `/` all tasks, `/c/[slug]` one group, `/tasks/new`, `/tasks/[id]`.

API (JSON):
- `GET /api/tasks` returns `{ mode, categories, tasks }`; `POST /api/tasks` creates (`title`, `category_id`, `assignee`, `due_date`, `priority`, `notes`, `steps[]`, `created_by`).
- `GET|PATCH|DELETE /api/tasks/[id]` (PATCH also takes `actor`, a display name for the history).
- `POST /api/tasks/[id]/steps` (`title`); `PATCH|DELETE /api/steps/[id]` (`done`, `title`).

Data model (`db/schema.sql`): `categories` (slug, name, area: high_performance, pathway, governance), `tasks`, `task_steps`, `task_events` (history). Assignee and created_by are free text for now; a `people` table can replace them when login or CoachOS arrives. All storage sits behind `src/lib/types.ts` `Store`, with `pg-store.ts` and `memory-store.ts`.

## Tests

With the app running: `BASE=http://localhost:3000 npm test` (API smoke test).

## Notes

- Seed data contains no real people. Sample tasks are marked `[Sample]`.
- Tables have row level security on with no policies, so Supabase's public API cannot read them. The app uses the direct database connection.
- Brand: logo in `public/logo.png`, SBSA red `#D01C2F`, Singapore flag as inline SVG.
