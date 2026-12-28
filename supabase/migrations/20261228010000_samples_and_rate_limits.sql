-- Step 1: only adds things, so it is safe to run while the old code is live.

-- Label the made-up resumes. Made-up resumes can't be verified.
alter table public.resumes add column is_sample boolean not null default false;
update public.resumes set is_sample = true, verified = false where id between 15 and 25;

-- Your own resumes, for the profile page (user_id itself becomes private in step 2).
create function public.my_resumes()
returns setof public.resumes
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.resumes where user_id = auth.uid() order by created_at desc;
$$;
revoke execute on function public.my_resumes() from public, anon;
grant execute on function public.my_resumes() to authenticated;

-- Usage counters. Only the server can see or change them.
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  uses integer not null,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant select, insert, update, delete on public.rate_limits to service_role;

-- Counts one use and says whether it is within the limit.
create function public.use_rate_limit(p_key text, p_max integer, p_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_uses integer;
begin
  delete from public.rate_limits where window_start < now() - interval '2 days';
  insert into public.rate_limits as r (key, window_start, uses)
  values (p_key, to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds), 1)
  on conflict (key, window_start) do update set uses = r.uses + 1
  returning uses into v_uses;
  return v_uses <= p_max;
end;
$$;
revoke execute on function public.use_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.use_rate_limit(text, integer, integer) to service_role;
