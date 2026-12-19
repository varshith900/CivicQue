-- CivicQue Initial Schema, Triggers, RLS Policies, and Storage
-- Enable UUID extension
create extension if not exists "pgcrypto";

-- 1. WARDS
create table if not exists public.wards (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  zone text not null,
  city text not null,
  created_at timestamptz not null default now()
);

-- 2. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  role text not null default 'resident' check (role in ('resident', 'coordinator', 'worker')),
  ward_id uuid references public.wards(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 3. ISSUES
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  ward_id uuid not null references public.wards(id) on delete restrict,
  reported_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null check (
    category in (
      'overflowing_bin',
      'illegal_dumping',
      'missed_collection',
      'street_litter',
      'poor_segregation',
      'drainage_waste'
    )
  ),
  description text not null,
  latitude double precision not null,
  longitude double precision not null,
  address text,
  landmark text,
  photo_before_url text not null,
  photo_after_url text,
  status text not null default 'reported' check (
    status in ('reported', 'assigned', 'in_progress', 'pending_verification', 'resolved')
  ),
  priority text not null default 'medium' check (
    priority in ('low', 'medium', 'high', 'urgent')
  ),
  upvotes_count integer not null default 0,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  assigned_at timestamptz,
  closed_at timestamptz
);

-- 4. ISSUE EVENTS
create table if not exists public.issue_events (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);

-- 5. ISSUE UPVOTES
create table if not exists public.issue_upvotes (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (issue_id, user_id)
);

-- INDEXES
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_ward_id on public.profiles(ward_id);
create index if not exists idx_issues_ward_id on public.issues(ward_id);
create index if not exists idx_issues_reported_by on public.issues(reported_by);
create index if not exists idx_issues_assigned_to on public.issues(assigned_to);
create index if not exists idx_issues_status on public.issues(status);
create index if not exists idx_issue_events_issue_id on public.issue_events(issue_id);
create index if not exists idx_issue_upvotes_issue_id on public.issue_upvotes(issue_id);
create index if not exists idx_issue_upvotes_user_id on public.issue_upvotes(user_id);

-- TRIGGERS & FUNCTIONS

-- Auto-create profile on auth.users signup (always defaults to 'resident')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'phone',
    'resident'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Prevent non-service-role users from changing their own role
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role then
    -- Only allow role changes if executed by service_role / postgres admin
    if current_setting('request.jwt.claim.role', true) = 'authenticated' then
      raise exception 'Users cannot change their own role';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row execute procedure public.prevent_role_self_escalation();

-- Sync upvotes_count on issues when issue_upvotes changes
create or replace function public.sync_issue_upvotes_count()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.issues
    set upvotes_count = upvotes_count + 1
    where id = new.issue_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.issues
    set upvotes_count = greatest(0, upvotes_count - 1)
    where id = old.issue_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_sync_issue_upvotes_insert on public.issue_upvotes;
create trigger trg_sync_issue_upvotes_insert
  after insert on public.issue_upvotes
  for each row execute procedure public.sync_issue_upvotes_count();

drop trigger if exists trg_sync_issue_upvotes_delete on public.issue_upvotes;
create trigger trg_sync_issue_upvotes_delete
  after delete on public.issue_upvotes
  for each row execute procedure public.sync_issue_upvotes_count();

-- HELPER FUNCTIONS FOR RLS
create or replace function public.current_user_role()
returns text
language sql
stable
security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_ward()
returns uuid
language sql
stable
security definer set search_path = public
as $$
  select ward_id from public.profiles where id = auth.uid();
$$;

-- ENABLE ROW LEVEL SECURITY
alter table public.wards enable row level security;
alter table public.profiles enable row level security;
alter table public.issues enable row level security;
alter table public.issue_events enable row level security;
alter table public.issue_upvotes enable row level security;

-- RLS POLICIES: WARDS
create policy "Wards are viewable by everyone"
  on public.wards for select
  using (true);

-- RLS POLICIES: PROFILES
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Coordinators can view profiles in their ward"
  on public.profiles for select
  using (
    public.current_user_role() = 'coordinator'
    and (ward_id = public.current_user_ward() or role = 'worker')
  );

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- RLS POLICIES: ISSUES
create policy "Authenticated users can view issues"
  on public.issues for select
  to authenticated
  using (
    public.current_user_role() = 'resident'
    or (public.current_user_role() = 'worker' and assigned_to = auth.uid())
    or (public.current_user_role() = 'coordinator' and ward_id = public.current_user_ward())
  );

create policy "Residents can create issues"
  on public.issues for insert
  to authenticated
  with check (
    reported_by = auth.uid()
    and status = 'reported'
  );

create policy "Workers can update their assigned issues"
  on public.issues for update
  to authenticated
  using (
    public.current_user_role() = 'worker'
    and assigned_to = auth.uid()
  )
  with check (
    public.current_user_role() = 'worker'
    and assigned_to = auth.uid()
    and status in ('in_progress', 'pending_verification')
  );

create policy "Coordinators can manage issues in their ward"
  on public.issues for update
  to authenticated
  using (
    public.current_user_role() = 'coordinator'
    and ward_id = public.current_user_ward()
  )
  with check (
    public.current_user_role() = 'coordinator'
    and ward_id = public.current_user_ward()
  );

-- RLS POLICIES: ISSUE EVENTS
create policy "Authenticated users can view issue events"
  on public.issue_events for select
  to authenticated
  using (true);

create policy "Authenticated users can create issue events"
  on public.issue_events for insert
  to authenticated
  with check (actor_id = auth.uid());

-- RLS POLICIES: ISSUE UPVOTES
create policy "Authenticated users can view upvotes"
  on public.issue_upvotes for select
  to authenticated
  using (true);

create policy "Users can upvote an issue once"
  on public.issue_upvotes for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Users can remove their own upvote"
  on public.issue_upvotes for delete
  to authenticated
  using (user_id = auth.uid());

-- STORAGE BUCKET FOR ISSUE PHOTOS
insert into storage.buckets (id, name, public)
values ('issue-photos', 'issue-photos', true)
on conflict (id) do nothing;

create policy "Public read access for issue photos"
  on storage.objects for select
  using (bucket_id = 'issue-photos');

create policy "Authenticated users can upload issue photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'issue-photos');
