// Chooses which resumes the chatbot reads. Everything, while it fits (about 15,000 tokens);
// after that, the ones that share the most words with the question.
const MAX_CHARS = 60000;

const COMMON = new Set("a an and are at be can did do does for from get have how i in is it me my of on or resume resumes should so that the their them they this those to was were what which who with you your".split(" "));
const words = (text) => new Set((text.toLowerCase().match(/[\p{L}\p{N}+#.]+/gu) ?? []).map((w) => w.replace(/\.+$/, "")).filter((w) => w && !COMMON.has(w)));

export function pickResumes(resumes, question, maxChars = MAX_CHARS) {
  const size = (r) => r.resume_text.length + 200;
  if (resumes.reduce((sum, r) => sum + size(r), 0) <= maxChars) return resumes;

  const asked = words(question);
  const score = (r) => {
    const count = (text) => [...words(text)].filter((w) => asked.has(w)).length;
    return count(r.resume_text) + 3 * count(`${r.role} ${r.company_name} ${r.industry}`);
  };
  let left = maxChars;
  return resumes
    .map((r) => [score(r), r])
    .sort((a, b) => b[0] - a[0]) // ties keep their order: newest first
    .map(([, r]) => r)
    .filter((r) => size(r) <= left && ((left -= size(r)), true));
}
