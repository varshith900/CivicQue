-- Duplicate issue detection (Haversine within ~100m), atomic upvote RPC, and Realtime

create or replace function public.find_nearby_open_issues(
  p_lat double precision,
  p_lng double precision,
  p_category text,
  p_radius_meters double precision default 100
)
returns table (
  id uuid,
  title text,
  description text,
  category text,
  status text,
  upvotes_count integer,
  photo_before_url text,
  created_at timestamptz,
  ward_name text,
  distance_meters double precision
)
language sql
stable
security definer set search_path = public
as $$
  select
    i.id,
    i.title,
    i.description,
    i.category,
    i.status,
    i.upvotes_count,
    i.photo_before_url,
    i.created_at,
    w.name as ward_name,
    (
      6371000 * acos(
        least(
          1.0,
          greatest(
            -1.0,
            cos(radians(p_lat)) * cos(radians(i.latitude)) *
            cos(radians(i.longitude) - radians(p_lng)) +
            sin(radians(p_lat)) * sin(radians(i.latitude))
          )
        )
      )
    ) as distance_meters
  from public.issues i
  join public.wards w on w.id = i.ward_id
  where i.status <> 'resolved'
    and i.category = p_category
    and (
      6371000 * acos(
        least(
          1.0,
          greatest(
            -1.0,
            cos(radians(p_lat)) * cos(radians(i.latitude)) *
            cos(radians(i.longitude) - radians(p_lng)) +
            sin(radians(p_lat)) * sin(radians(i.latitude))
          )
        )
      )
    ) <= p_radius_meters
  order by distance_meters asc
  limit 5;
$$;

-- Atomic, race-condition-free upvote for supporting an existing issue
create or replace function public.support_existing_issue(p_issue_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_inserted integer := 0;
  v_upvotes integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.issue_upvotes (issue_id, user_id)
  values (p_issue_id, v_user_id)
  on conflict (issue_id, user_id) do nothing;

  get diagnostics v_inserted = row_count;

  select upvotes_count into v_upvotes
  from public.issues
  where id = p_issue_id;

  return jsonb_build_object(
    'already_voted', v_inserted = 0,
    'upvotes_count', coalesce(v_upvotes, 0)
  );
end;
$$;

-- Enable Supabase Realtime on issues, issue_upvotes, and issue_events
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'issues'
  ) then
    alter publication supabase_realtime add table public.issues;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'issue_upvotes'
  ) then
    alter publication supabase_realtime add table public.issue_upvotes;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'issue_events'
  ) then
    alter publication supabase_realtime add table public.issue_events;
  end if;
end $$;
