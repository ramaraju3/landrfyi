import { NextResponse } from "next/server";
import { computeScore } from "../../../lib/match/core.js";
import { fetchJobText } from "../../../lib/match/jobs.js";
import { extractRequirements, assessResume } from "../../../lib/match/llm.js";

const MAX_RESUME_CHARS = 20000;
const MAX_JOB_CHARS = 30000;

const fail = (error, status, extra = {}) => NextResponse.json({ error, ...extra }, { status });

// Scores a resume against a job posting. Nothing is stored.
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const resumeText = body.resumeText?.trim();
  let jobText = body.jobText?.trim();

  if (!resumeText) return fail("Add your resume first.", 400);
  if (resumeText.length > MAX_RESUME_CHARS) return fail("That resume is over 20,000 characters.", 413);

  if (!jobText && body.jobUrl) {
    jobText = await fetchJobText(body.jobUrl).catch(() => null);
    if (!jobText) {
      return fail(
        "We can read job links from Greenhouse, Lever and Ashby. For other sites, paste the job description instead.",
        422,
        { needsPaste: true }
      );
    }
  }
  if (!jobText) return fail("Add a job link or paste the job description.", 400);
  if (jobText.length > MAX_JOB_CHARS) return fail("That job description is over 30,000 characters.", 413);

  try {
    const { title, requirements } = await extractRequirements(jobText);
    if (!requirements.length) return fail("We couldn't find any requirements in that posting.", 422);
    const assessments = await assessResume(requirements, resumeText);
    const { score, band } = computeScore(requirements, assessments);
    const byId = new Map(assessments.map((a) => [a.id, a]));
    return NextResponse.json({
      title,
      score,
      band,
      requirements: requirements.map((r) => ({
        ...r,
        status: byId.get(r.id)?.status ?? "missing",
        evidence: byId.get(r.id)?.evidence ?? "",
      })),
    });
  } catch (error) {
    console.error("Match error:", error?.message);
    return fail("Scoring is unavailable right now. Please try again in a moment.", 502);
  }
}
