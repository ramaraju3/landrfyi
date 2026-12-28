-- Step 2: run only after the new code is live. The old code reads user_id and would break.

-- Browsers can read everything except user_id, and can only fill in what the form sends.
-- Deleting goes through the server, which also removes the PDF.
revoke all on public.resumes from anon, authenticated;
grant select (id, created_at, role, company_tier, years_of_experience, year_hired, industry, resume_text,
  file_url, display_mode, company_name, company_domain, verified, view_count, is_sample)
  on public.resumes to anon, authenticated;
grant insert (role, company_tier, years_of_experience, year_hired, industry, resume_text,
  file_url, display_mode, company_name, company_domain, user_id)
  on public.resumes to anon, authenticated;
drop policy if exists "owner can delete" on public.resumes;

-- A resume may only link to a PDF in our own storage.
drop policy "public can insert" on public.resumes;
create policy "public can insert" on public.resumes for insert to public
with check (
  (user_id is null or user_id = auth.uid())
  and (file_url is null or file_url ~ '^https://wcvnokyudmmanwfagwkj\.supabase\.co/storage/v1/object/public/resumes/[0-9]+-[a-z0-9]+\.pdf$')
);

-- The visitor counter only needs reading and adding.
revoke all on public.page_views from anon, authenticated;
grant select, insert on public.page_views to anon, authenticated;

-- Storage: PDFs up to 1 MB with the names our form creates, and nobody can list the files.
update storage.buckets set file_size_limit = 1048576, allowed_mime_types = array['application/pdf'] where id = 'resumes';
drop policy if exists "public uploads i5g8va_1" on storage.objects;
drop policy if exists "public uploads i5g8va_0" on storage.objects;
create policy "upload resume pdfs" on storage.objects for insert to anon, authenticated
with check (bucket_id = 'resumes' and name ~ '^[0-9]+-[a-z0-9]+\.pdf$');
