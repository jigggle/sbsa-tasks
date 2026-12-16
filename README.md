# Singapore Baseball task tracker

Internal task tracker for men's baseball in Singapore (U10, U12, U15, U18, U23, Men's, grassroots, local, overseas, meetings). Staff sign in with their own account, add and update tasks, add steps, and share tasks with colleagues.

Stack: Next.js 16, React 19, Postgres (Supabase recommended) through `pg`. No other services.

## Run locally (demo mode, no database)

```
npm install
npm run dev
```

Open http://localhost:3000. With no `DATABASE_URL` the app saves to `data/dev-db.json` and shows a yellow demo banner. Delete that file to reset.

## Use a database

1. Create a Postgres database (see `SETUP-GUIDE.md`, written for non-technical use).
2. Run `db/schema.sql`, then `db/seed.sql`. If the database existed before accounts were added, run `db/migrations/001_accounts.sql` instead of schema.sql (safe to run twice).
3. Copy `.env.example` to `.env.local` and set `DATABASE_URL` (Supabase transaction pooler string), `SESSION_SECRET` (random, 32+ characters; make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) and, for first-time setup only, `ADMIN_SETUP_TOKEN`.

## Routes and API (stable, for the later CoachOS integration)

Pages: `/` all tasks, `/c/[slug]` one group, `/tasks/new`, `/tasks/[id]`.

API (JSON):
- `GET /api/tasks` returns `{ mode, categories, tasks }`; `POST /api/tasks` creates (`title`, `category_id`, `assignee`, `due_date`, `priority`, `notes`, `steps[]`, `created_by`).
- `GET|PATCH|DELETE /api/tasks/[id]` (PATCH also takes `actor`, a display name for the history).
- `POST /api/tasks/[id]/steps` (`title`); `PATCH|DELETE /api/steps/[id]` (`done`, `title`).

Data model (`db/schema.sql`): `categories` (slug, name, area: high_performance, pathway, governance), `tasks`, `task_steps`, `task_events` (history), plus `accounts`, `task_collaborators`, `password_tokens`, `login_attempts`. Assignee and created_by are free text for now; a `people` table can replace them when login or CoachOS arrives. All storage sits behind `src/lib/types.ts` `Store`, with `pg-store.ts` and `memory-store.ts`.

## Tests

With the app running: `BASE=http://localhost:3000 npm test` (API smoke test).

## Notes

- Seed data contains no real people. Sample tasks are marked `[Sample]`.
- Tables have row level security on with no policies, so Supabase's public API cannot read them. The app uses the direct database connection.
- Brand: logo in `public/logo.png`, SBSA red `#D01C2F`, Singapore flag as inline SVG.

## Accounts and permissions

Environment variables: `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_SETUP_TOKEN` (temporary, 16+ letters and numbers, no spaces or quotes; remove after the first admin exists). See `.env.example`. Keep staff lists (CSV files) outside the project or in `private/`, which git ignores.

Demo mode (no database) has fixed demo accounts: `demo-admin`, `demo-alex`, `demo-bea`, `demo-cal`. Their passwords are shown on the demo banner and only exist in demo mode.

Account commands (run from the project folder; they read `DATABASE_URL` from `.env.local`):
- `npm run accounts -- import people.csv` previews a staff import. Add `--apply` to make the accounts.
- `npm run accounts -- create-admin --username <name> --email <address>`
- `npm run accounts -- reset <login>` and `npm run accounts -- disable <login>`

Who can do what:

| Action | Not signed in | Member | Collaborator on the task | Task owner | Admin |
|---|---|---|---|---|---|
| View tasks | no | yes | yes | yes | yes |
| Create a task | no | yes | yes | yes | yes |
| Edit task and steps | no | no | yes | yes | yes |
| Delete task | no | no | no | yes | yes |
| Manage collaborators | no | no | only remove self | yes | yes |
| Manage accounts | no | no | no | no | yes |

Tasks created before accounts existed have no owner, so only an admin can edit or delete them.

Extra API (all need sign in unless noted): `POST /api/auth/login` (open), `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/password`, `GET /api/accounts`, `POST /api/tasks/[id]/collaborators`, `DELETE /api/tasks/[id]/collaborators/[accountId]`. Admin only: `GET|POST /api/admin/accounts`, `PATCH /api/admin/accounts/[id]`, `POST /api/admin/accounts/[id]/reset-password`, `POST /api/admin/import`, `POST /api/admin/tasks/[id]/owner`. The `created_by` and `actor` fields are no longer accepted; the signed-in account is used.
