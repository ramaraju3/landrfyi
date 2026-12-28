// "Sample" for made-up examples, "Verified" for confirmed work emails, otherwise nothing.
export default function ResumeBadge({ resume }) {
  const base = "text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap";
  if (resume.is_sample) {
    return <span title="A made-up example, not a real person's resume" className={`${base} bg-amber-100 text-amber-800`}>Sample</span>;
  }
  if (resume.verified) return <span className={`${base} bg-green-100 text-green-600`}>✅ Verified</span>;
  return null;
}
