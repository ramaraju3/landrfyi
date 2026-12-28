-- Step 2: run only after the new code is live. The old submit page writes from the browser.
-- Submitting now goes through the server, which requires sign-in and creates the PDF itself.
revoke insert on public.resumes from anon, authenticated;
drop policy "public can insert" on public.resumes;
drop policy "upload resume pdfs" on storage.objects;
