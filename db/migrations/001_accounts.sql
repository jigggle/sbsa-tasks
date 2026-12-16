-- Migration 001: accounts, sign-in and task sharing.
-- Paste into the Supabase SQL Editor and click Run. Safe to run twice.
-- Needs the tables from db/schema.sql to exist first.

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
