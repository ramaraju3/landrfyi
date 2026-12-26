// Pure helpers for the job-match score: no network and no model calls,
// so they can be unit tested with `node --test`.

const PATH_PART = /^[A-Za-z0-9_.-]{1,100}$/;

// Map a job link to the public JSON API of the ATS that hosts it.
// Only these fixed API hosts are ever fetched, so a user-supplied URL
// can't point the server at anything else.
export function parseJobUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (!parts.length || !parts.every((p) => PATH_PART.test(p))) return null;
  const host = url.hostname.toLowerCase();

  if (
    (host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") &&
    parts.length === 3 &&
    parts[1] === "jobs"
  ) {
    return {
      source: "greenhouse",
      apiUrl: `https://boards-api.greenhouse.io/v1/boards/${parts[0]}/jobs/${parts[2]}`,
    };
  }
  if (host === "jobs.lever.co" && parts.length >= 2) {
    return {
      source: "lever",
      apiUrl: `https://api.lever.co/v0/postings/${parts[0]}/${parts[1]}?mode=json`,
    };
  }
  if (host === "jobs.ashbyhq.com" && parts.length >= 2) {
    return {
      source: "ashby",
      apiUrl: `https://api.ashbyhq.com/posting-api/job-board/${parts[0]}`,
      jobPath: `/${parts[0]}/${parts[1]}`,
    };
  }
  return null;
}

function decodeEntities(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

// Greenhouse sends entity-escaped HTML, so decode, strip tags, decode again.
export function htmlToText(html) {
  const stripped = decodeEntities(html)
    .replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(stripped).replace(/\n{3,}/g, "\n\n").trim();
}

const CREDIT = { met: 1, partial: 0.5, missing: 0 };

// The score is computed here from the per-requirement verdicts, not asked
// of the model, so the same verdicts always give the same number.
export function computeScore(requirements, assessments) {
  const status = new Map(assessments.map((a) => [a.id, a.status]));
  const coverage = (importance) => {
    const reqs = requirements.filter((r) => r.importance === importance);
    if (!reqs.length) return null;
    return reqs.reduce((sum, r) => sum + (CREDIT[status.get(r.id)] ?? 0), 0) / reqs.length;
  };
  const must = coverage("must");
  const nice = coverage("nice");
  if (must === null && nice === null) return { score: 0, band: "weak" };
  const raw = must === null ? nice : nice === null ? must : 0.8 * must + 0.2 * nice;
  const score = Math.round(raw * 100);
  return { score, band: score >= 75 ? "strong" : score >= 50 ? "partial" : "weak" };
}
