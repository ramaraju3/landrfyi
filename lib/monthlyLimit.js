// One resume every 30 days. Shared by /submit and /api/resume/save; the database enforces it too.
const WAIT_MS = 30 * 24 * 60 * 60 * 1000;

// Given someone's own resumes, returns the date they can share another, or null if they can now.
export function nextShareDate(resumes) {
  const latest = Math.max(0, ...resumes.filter((r) => !r.is_sample).map((r) => new Date(r.created_at).getTime()));
  return latest + WAIT_MS > Date.now() ? new Date(latest + WAIT_MS) : null;
}

export const formatDate = (date) => date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
