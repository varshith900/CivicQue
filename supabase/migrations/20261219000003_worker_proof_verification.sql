-- Field Worker Proof of Resolution & Coordinator Verification

alter table public.issues
  add column if not exists completion_note text,
  add column if not exists proof_submitted_at timestamptz,
  add column if not exists rejection_reason text;

-- Enforce that only coordinators can mark an issue as resolved/verified or set closed_at
create or replace function public.enforce_issue_verification_role()
returns trigger
language plpgsql
security definer
as $$
declare
  actor_role text;
begin
  if (new.status = 'resolved' and old.status is distinct from 'resolved')
     or (new.closed_at is not null and old.closed_at is null) then
    select role into actor_role
    from public.profiles
    where id = auth.uid();

    if actor_role is distinct from 'coordinator' then
      raise exception 'Only a coordinator can verify and close an issue.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_issue_verification_role on public.issues;
create trigger trg_enforce_issue_verification_role
before update on public.issues
for each row
execute function public.enforce_issue_verification_role();
