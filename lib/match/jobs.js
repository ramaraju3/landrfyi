import { parseJobUrl, htmlToText } from "./core.js";

const MAX_JOB_CHARS = 30000;

// Returns the posting as plain text, or null when the link isn't a
// supported ATS or the posting can't be read.
export async function fetchJobText(jobUrl) {
  const target = parseJobUrl(jobUrl);
  if (!target) return null;

  const res = await fetch(target.apiUrl, { signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!res.ok) return null;
  const data = await res.json();

  let text = null;
  if (target.source === "greenhouse") {
    text = `${data.title}\n\n${htmlToText(data.content || "")}`;
  } else if (target.source === "lever") {
    text = [
      data.text,
      data.descriptionPlain,
      ...(data.lists || []).map((l) => `${l.text}\n${htmlToText(l.content || "")}`),
      data.additionalPlain,
    ]
      .filter(Boolean)
      .join("\n\n");
  } else if (target.source === "ashby") {
    const job = (data.jobs || []).find(
      (j) => j.jobUrl && new URL(j.jobUrl).pathname.replace(/\/$/, "") === target.jobPath
    );
    if (job) text = `${job.title}\n\n${job.descriptionPlain || ""}`;
  }
  return text ? text.slice(0, MAX_JOB_CHARS) : null;
}
