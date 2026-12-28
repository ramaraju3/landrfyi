const MARK = "[REDACTED]";

// Replaces text[start..end] with [REDACTED], plus every other whole-word match
// of the same text (ignoring case), so a name only has to be selected once.
export function redactSelection(text, start, end) {
  const selected = text.slice(start, end);
  const target = selected.trim();
  if (!target) return text;
  start += selected.indexOf(target);
  end = start + target.length;

  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "giu");
  return text.slice(0, start).replace(matches, MARK) + MARK + text.slice(end).replace(matches, MARK);
}
