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
