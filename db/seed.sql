-- Categories and a few sample tasks. Run after schema.sql. Safe to run again.
-- Sample tasks are marked is_sample = true and start with "[Sample]". Delete them in the app when you are ready.

insert into categories (slug, name, area, sort) values
  ('u10',        'U10',        'high_performance', 10),
  ('u12',        'U12',        'high_performance', 20),
  ('u15',        'U15',        'high_performance', 30),
  ('u18',        'U18',        'high_performance', 40),
  ('u23',        'U23',        'high_performance', 50),
  ('mens',       'Men''s',     'high_performance', 60),
  ('grassroots', 'Grassroots', 'pathway',          70),
  ('local',      'Local leagues and events', 'pathway', 80),
  ('overseas',   'Overseas tournaments and camps', 'pathway', 90),
  ('meetings',   'Meetings (BFA, WBSC, SBSA)', 'governance', 100)
on conflict (slug) do nothing;

do $$
declare t uuid;
begin
  if not exists (select 1 from tasks where is_sample) then
    insert into tasks (title, notes, category_id, status, priority, due_date, assignee, is_sample)
      values ('[Sample] Confirm U15 squad for the regional tournament', 'Example task. Delete me.',
              (select id from categories where slug='u15'), 'doing', 'high', current_date + 14, 'Coach A', true)
      returning id into t;
    insert into task_steps (task_id, title, done, position) values
      (t, 'Finalise trial results', true, 1), (t, 'Send squad list to parents', false, 2), (t, 'Book flights', false, 3);

    insert into tasks (title, notes, category_id, status, priority, due_date, assignee, is_sample)
      values ('[Sample] Prepare papers for the next BFA meeting', 'Example task. Delete me.',
              (select id from categories where slug='meetings'), 'todo', 'normal', current_date + 30, 'Staff B', true);

    insert into tasks (title, notes, category_id, status, priority, assignee, is_sample)
      values ('[Sample] Run a school clinic for new players', 'Example task. Delete me.',
              (select id from categories where slug='grassroots'), 'todo', 'low', '', true)
      returning id into t;
    insert into task_steps (task_id, title, position) values (t, 'Pick a school', 1), (t, 'Plan the session', 2);
  end if;
end $$;
