import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkLimit } from "../../../../lib/limits";
import { createResumeFile, deleteResumeFile } from "../../../../lib/resumeFiles";
import { findPersonalDetails } from "../../../../lib/personalDetails";
import { nextShareDate, formatDate } from "../../../../lib/monthlyLimit";

// Saves a new resume, or changes to one you own. Browsers can't write to the table themselves.
// Created on first request so builds work without env vars.
let client;
const getSupabase = () =>
  (client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

const fail = (error, status) => NextResponse.json({ error }, { status });
const text = (value, max) => (typeof value === "string" && value.trim().length <= max ? value.trim() : "");
const number = (value, min, max) => {
  const n = Number(value);
  return value !== "" && value != null && Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const sameCompany = (a, b) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

const limitMessage = (date) =>
  `You can share one resume every 30 days. Until ${formatDate(date)}, you can edit or delete your current one on your profile page.`;

export async function POST(request) {
  let newFile = null;
  try {
    const supabase = getSupabase();
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const { data: auth } = token ? await supabase.auth.getUser(token) : { data: null };
    if (!auth?.user) return fail("Please sign in to share a resume.", 401);
    const userId = auth.user.id;

    const body = (await request.json().catch(() => null)) ?? {};
    const domain = text(body.company_domain, 100).toLowerCase();
    const fields = {
      role: text(body.role, 100),
      company_name: text(body.company_name, 100),
      company_domain: /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(domain) ? domain : "",
      industry: text(body.industry, 50),
      years_of_experience: number(body.years_of_experience, 0, 40),
      year_hired: number(body.year_hired, 2015, new Date().getFullYear() + 1),
      resume_text: text(body.resume_text, 10000),
      display_mode: body.display_mode === "file" ? "file" : "text",
    };
    if (!fields.role || !fields.company_name || !fields.industry) {
      return fail("Please fill in the role, company and industry (up to 100 characters each).", 400);
    }
    if (fields.years_of_experience === null || fields.year_hired === null) {
      return fail("Please check the years of experience and the year hired.", 400);
    }
    if (fields.resume_text.length < 200) {
      return fail("The resume text must be between 200 and 10,000 characters.", 400);
    }
    if (findPersonalDetails(`${fields.role}\n${fields.company_name}\n${fields.resume_text}`).length > 0) {
      return fail("Please remove email addresses, phone numbers and links first. They would be public.", 400);
    }

    const limited = await checkLimit("submit", userId);
    if (limited) return fail(limited.error, limited.status);

    const { data: mine, error: mineError } = await supabase
      .from("resumes")
      .select("id, company_name, file_url, created_at, is_sample")
      .eq("user_id", userId);
    if (mineError) throw mineError;

    let existing = null;
    if (body.resumeId != null) {
      existing = mine.find((r) => String(r.id) === String(body.resumeId));
      if (!existing) return fail("Resume not found.", 404);
    } else {
      const date = nextShareDate(mine);
      if (date) return fail(limitMessage(date), 429);
    }

    if (fields.display_mode === "file") newFile = await createResumeFile(supabase, fields.resume_text);
    fields.file_url = newFile;

    let id;
    if (existing) {
      // A badge belongs to one company. Cancel it, and any unused link, before the company changes.
      if (!sameCompany(existing.company_name, fields.company_name)) {
        const { error } = await supabase.from("resume_private").delete().eq("resume_id", existing.id);
        if (error) throw error;
        fields.verified = false;
      }
      const { data, error } = await supabase
        .from("resumes")
        .update(fields)
        .eq("id", existing.id)
        .eq("user_id", userId)
        .select("id")
        .single();
      if (error) throw error;
      id = data.id;
    } else {
      const { data, error } = await supabase
        .from("resumes")
        .insert({ ...fields, user_id: userId })
        .select("id")
        .single();
      // The database has the final say, in case two requests arrive at once.
      if (error?.message?.includes("monthly_limit")) {
        await deleteResumeFile(supabase, newFile, 0);
        return fail("You can share one resume every 30 days. You can edit or delete your current one on your profile page.", 429);
      }
      if (error) throw error;
      id = data.id;
    }
    newFile = null; // saved: nothing to clean up if the next step fails

    if (existing?.file_url) {
      await deleteResumeFile(supabase, existing.file_url, 0).catch((e) => console.error("Old PDF not deleted:", e?.message));
    }
    return NextResponse.json({ id });
  } catch (error) {
    console.error("Save resume error:", error?.name, error?.message);
    if (newFile) await deleteResumeFile(getSupabase(), newFile, 0).catch(() => {});
    return fail("Something went wrong. Please try again.", 500);
  }
}
