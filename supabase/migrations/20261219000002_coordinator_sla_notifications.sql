-- Coordinator Dispatch, Configurable SLA Management, and Worker Notifications

-- 1. Configurable SLA durations table
create table if not exists public.sla_configs (
  id uuid primary key default gen_random_uuid(),
  priority text not null check (priority in ('low', 'medium', 'high', 'urgent')),
  category text check (
    category is null or category in (
      'overflowing_bin',
      'illegal_dumping',
      'missed_collection',
      'street_litter',
      'poor_segregation',
      'drainage_waste'
    )
  ),
  duration_hours integer not null check (duration_hours > 0),
  updated_at timestamptz not null default now(),
  unique (priority, category)
);

-- Seed default priority-based SLA durations (Critical/urgent: 2h, High: 6h, Medium: 12h, Low: 24h)
insert into public.sla_configs (priority, category, duration_hours) values
  ('urgent', null, 2),
  ('high', null, 6),
  ('medium', null, 12),
  ('low', null, 24)
on conflict (priority, category) do nothing;

alter table public.sla_configs enable row level security;

create policy "Anyone can read SLA configs"
  on public.sla_configs for select
  using (true);

create policy "Coordinators can manage SLA configs"
  on public.sla_configs for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'coordinator'
    )
  );

-- 2. Add sla_deadline to issues and calculate server-side via trigger
alter table public.issues
  add column if not exists sla_deadline timestamptz;

create or replace function public.compute_issue_sla_deadline(
  p_priority text,
  p_category text,
  p_created_at timestamptz
)
returns timestamptz
language plpgsql
stable
as $$
declare
  v_hours integer;
begin
  -- Check category + priority specific config first, then priority default
  select duration_hours into v_hours
  from public.sla_configs
  where priority = p_priority
    and (category = p_category or category is null)
  order by category nulls last
  limit 1;

  if v_hours is null then
    v_hours := case p_priority
      when 'urgent' then 2
      when 'high' then 6
      when 'medium' then 12
      else 24
    end;
  end if;

  return coalesce(p_created_at, now()) + make_interval(hours => v_hours);
end;
$$;

create or replace function public.set_issue_sla_deadline()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' or new.priority is distinct from old.priority or new.category is distinct from old.category or new.sla_deadline is null then
    new.sla_deadline := public.compute_issue_sla_deadline(new.priority, new.category, new.created_at);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_issue_sla_deadline on public.issues;
create trigger trg_set_issue_sla_deadline
  before insert or update on public.issues
  for each row execute procedure public.set_issue_sla_deadline();

-- Backfill existing issues
update public.issues
set sla_deadline = public.compute_issue_sla_deadline(priority, category, created_at)
where sla_deadline is null;

-- 3. Notifications table for in-app worker & coordinator notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  issue_id uuid references public.issues(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_id on public.notifications(user_id);
create index if not exists idx_notifications_is_read on public.notifications(user_id, is_read);

alter table public.notifications enable row level security;

create policy "Users can view their own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "Users can update their own notifications"
  on public.notifications for update
  using (auth.uid() = user_id);

create policy "Authenticated users can create notifications"
  on public.notifications for insert
  with check (auth.role() = 'authenticated');

-- Enable realtime for notifications
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- 4. Record upvote events in issue_events
create or replace function public.log_issue_upvote_event()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.issue_events (issue_id, actor_id, action, note)
    values (new.issue_id, new.user_id, 'Issue upvoted', 'Resident upvoted this issue');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_log_issue_upvote_event on public.issue_upvotes;
create trigger trg_log_issue_upvote_event
  after insert on public.issue_upvotes
  for each row execute procedure public.log_issue_upvote_event();
