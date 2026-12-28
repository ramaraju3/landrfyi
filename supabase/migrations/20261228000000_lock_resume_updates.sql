-- Browsers can no longer edit resumes. Before, the person who submitted a resume
-- could set verified = true, change the company after being verified, or fake view_count.
-- The site has no edit feature; the server (service role) is not affected.
drop policy if exists "owner can update" on public.resumes;
revoke update on public.resumes from anon, authenticated;

-- Count views for everyone. Before, only views by the resume's own submitter counted.
create or replace function public.increment_view_count(resume_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.resumes set view_count = coalesce(view_count, 0) + 1 where id::text = resume_id;
$$;
