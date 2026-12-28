import { NextResponse } from "next/server";
import { anonymizeResume } from "../../../lib/anonymize";

export async function POST(request) {
  const { resumeText } = await request.json().catch(() => ({}));

  const { text, error, status } = await anonymizeResume(request, resumeText);
  if (error) return NextResponse.json({ error }, { status });

  return NextResponse.json({ anonymized: text });
}
