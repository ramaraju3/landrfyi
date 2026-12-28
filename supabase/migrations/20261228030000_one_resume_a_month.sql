-- Step 1: safe to run while the old code is live.
-- One resume per account every 30 days. Deleting a resume frees the slot; samples don't count.
create function public.enforce_monthly_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and not new.is_sample then
    -- One at a time per person, so two requests at once can't both pass.
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
    if exists (
      select 1 from public.resumes
      where user_id = new.user_id and not is_sample and created_at > now() - interval '30 days'
    ) then
      raise exception 'monthly_limit';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.enforce_monthly_limit() from public, anon, authenticated;

create trigger enforce_monthly_limit before insert on public.resumes
for each row execute function public.enforce_monthly_limit();
