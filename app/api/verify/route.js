import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isPersonalEmail } from "../../../lib/workEmail";
import { matchCompany } from "../../../lib/companyMatch";
import { checkLimit } from "../../../lib/limits";

// Service-role client: writes secrets to the private table, which is
// unreadable by anon/authenticated. This key must never be exposed client-side.
// Created on first request, so `next build` works without env vars.
let client;
const getSupabase = () =>
  (client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

const EMAIL_REGEX = /^[^\s@,;<>"]+@([a-z0-9-]+\.)+[a-z]{2,}$/i;
const RESEND_WAIT_MS = 60 * 1000;

const fail = (error, status) => NextResponse.json({ error }, { status });

export async function POST(request) {
  try {
    const supabase = getSupabase();
    const accessToken = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const { data: auth } = accessToken ? await supabase.auth.getUser(accessToken) : { data: null };
    if (!auth?.user) return fail("Please log in to get a verified badge.", 401);

    // checkOnly: /submit checks the email against the company before saving the resume.
    const { resumeId, workEmail, companyName, checkOnly } = await request.json().catch(() => ({}));

    if (typeof workEmail !== "string" || !EMAIL_REGEX.test(workEmail)) {
      return fail("Please enter a valid work email address.", 400);
    }
    if (isPersonalEmail(workEmail)) {
      return fail("Please use your work email, not a personal one.", 400);
    }

    const limited = await checkLimit("verify", auth.user.id);
    if (limited) return fail(limited.error, limited.status);

    let company = companyName;
    if (!checkOnly) {
      const { data: resume, error: resumeError } = await supabase
        .from("resumes")
        .select("company_name, verified")
        .eq("id", resumeId)
        .eq("user_id", auth.user.id) // only the person who submitted it
        .maybeSingle();
      if (resumeError) throw resumeError;
      if (!resume) return fail("Resume not found.", 404);
      if (resume.verified) return fail("This resume is already verified.", 400);
      company = resume.company_name; // what the badge will appear next to
    }

    const match = typeof company === "string" ? await matchCompany(workEmail, company) : "unknown";
    if (match === "mismatch") {
      return fail(`That email doesn't belong to ${company}. Use your ${company} work email to get verified.`, 400);
    }
    if (match === "unknown") {
      return fail("We couldn't confirm which email address this company uses, so we can't verify it right now.", 422);
    }
    if (checkOnly) return NextResponse.json({ success: true });

    const { data: previous } = await supabase
      .from("resume_private")
      .select("token_created_at")
      .eq("resume_id", resumeId)
      .maybeSingle();
    if (previous && Date.now() - new Date(previous.token_created_at).getTime() < RESEND_WAIT_MS) {
      return fail("We just sent you an email. Please wait a minute before trying again.", 429);
    }

    const token = randomBytes(32).toString("hex");

    const { error } = await supabase
      .from("resume_private")
      .upsert(
        {
          resume_id: resumeId,
          work_email: workEmail,
          verification_token: token,
          token_created_at: new Date().toISOString(),
        },
        { onConflict: "resume_id" }
      );

    if (error) throw error;

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": process.env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "landr.fyi", email: "noreply@mg.landr.fyi" },
        to: [{ email: workEmail }],
        subject: "Verify your resume submission on landr.fyi",
        htmlContent: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <h1 style="color: #4f46e5; font-size: 28px; margin-bottom: 8px;">landr.fyi</h1>
            <p style="color: #6b7280; margin-bottom: 32px;">Resume transparency for job seekers</p>
            <h2 style="font-size: 20px; margin-bottom: 16px;">Verify your resume submission</h2>
            <p style="color: #374151; line-height: 1.6; margin-bottom: 24px;">
              Thanks for contributing to landr.fyi! Click the button below to verify your work email and get a verified badge on your resume.
            </p>
            <a href="https://landr.fyi/verify?token=${token}&id=${resumeId}"
               style="background: #4f46e5; color: white; padding: 14px 28px; border-radius: 50px; text-decoration: none; font-weight: 600; display: inline-block; margin-bottom: 24px;">
              ✅ Verify My Submission
            </a>
            <p style="color: #9ca3af; font-size: 14px;">
              This link expires in 24 hours. If you did not submit a resume to landr.fyi, you can safely ignore this email.
            </p>
          </div>
        `,
      }),
    });

    if (!res.ok) {
      const error = await res.json();
      console.error("Brevo error:", error);
      return NextResponse.json({ error: "Failed to send verification email" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Verify error:", error);
    return NextResponse.json({ error: "Failed to send verification email" }, { status: 500 });
  }
}
