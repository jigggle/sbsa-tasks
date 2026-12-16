-- Singapore Baseball task tracker. Run once in the Supabase SQL Editor.
-- Safe to run again: it only creates what is missing.

create extension if not exists pgcrypto;

create table if not exists categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name       text not null,
  area       text not null check (area in ('high_performance','pathway','governance')),
  sort       int  not null default 0
);

create table if not exists tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  notes       text not null default '',
  category_id uuid references categories(id) on delete set null,
  status      text not null default 'todo' check (status in ('todo','doing','blocked','done')),
  priority    text not null default 'normal' check (priority in ('low','normal','high')),
  due_date    date,
  assignee    text not null default '',
  is_sample   boolean not null default false,
  created_by  text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists task_steps (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references tasks(id) on delete cascade,
  title      text not null,
  done       boolean not null default false,
  position   int not null default 0,
  created_at timestamptz not null default now(),
  done_at    timestamptz
);

create table if not exists task_events (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references tasks(id) on delete cascade,
  text       text not null,
  at         timestamptz not null default now()
);

create index if not exists tasks_category_idx on tasks(category_id);
create index if not exists tasks_status_idx   on tasks(status);
create index if not exists steps_task_idx     on task_steps(task_id, position);
create index if not exists events_task_idx    on task_events(task_id, at);

-- Lock the public Supabase API out of these tables. The app connects directly
-- with the database password, which is not affected by this.
alter table categories  enable row level security;
alter table tasks       enable row level security;
alter table task_steps  enable row level security;
alter table task_events enable row level security;

-- ===== Accounts and sharing (same as db/migrations/001_accounts.sql) =====

-- Accounts and sharing. Safe to run more than once.

create table if not exists accounts (
  id                   uuid primary key default gen_random_uuid(),
  username             text not null,
  email                text,
  display_name         text not null,
  role                 text not null default 'member' check (role in ('admin','member')),
  group_name           text not null default '',
  password_hash        text,
  disabled             boolean not null default false,
  must_change_password boolean not null default false,
  session_version      int not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index if not exists accounts_username_uidx on accounts (lower(username));
create unique index if not exists accounts_email_uidx on accounts (lower(email)) where email is not null;

create table if not exists password_tokens (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at    timestamptz
);

create table if not exists login_attempts (
  key          text primary key,
  fails        int not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz
);

create table if not exists task_collaborators (
  task_id    uuid not null references tasks(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  added_at   timestamptz not null default now(),
  primary key (task_id, account_id)
);

-- Old tasks keep owner_id empty, so only an admin can edit or delete them.
alter table tasks       add column if not exists owner_id uuid references accounts(id) on delete set null;
alter table task_events add column if not exists actor_id uuid references accounts(id) on delete set null;

create index if not exists tasks_owner_idx         on tasks(owner_id);
create index if not exists collaborators_acct_idx  on task_collaborators(account_id);
create index if not exists password_tokens_acct_idx on password_tokens(account_id);

alter table accounts           enable row level security;
alter table password_tokens    enable row level security;
alter table login_attempts     enable row level security;
alter table task_collaborators enable row level security;
