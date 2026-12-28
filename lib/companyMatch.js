// Server only: does this email belong to the company named on the resume?
import { emailDomain } from "./workEmail";

// "Stripe, Inc." and "stripe" are the same company.
const normalize = (name) =>
  name
    .toLowerCase()
    .replace(/[\s,]+(inc|llc|ltd|limited|corp|corporation|co|plc|gmbh)\.?\s*$/, "")
    .replace(/[^\p{L}\p{N}]/gu, "");

// Returns "match", "mismatch", or "unknown" (company not found, or lookup down).
// The company's domain is looked up here, never taken from the browser, which could send any domain.
export async function matchCompany(email, companyName) {
  const company = normalize(companyName || "");
  if (!company) return "unknown";

  let suggestions;
  try {
    const res = await fetch(
      `https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(companyName.trim())}`,
      { signal: AbortSignal.timeout(5000), cache: "no-store" }
    );
    if (!res.ok) throw new Error(`status ${res.status}`);
    suggestions = await res.json();
  } catch (error) {
    console.error("Company lookup failed:", error?.message);
    return "unknown";
  }

  // The lookup is fuzzy, so keep only this exact company, by name or by domain (McKinsey → mckinsey.com).
  const domains = suggestions
    .filter((s) => s.domain && (normalize(s.name || "") === company || normalize(s.domain.split(".")[0]) === company))
    .map((s) => s.domain.toLowerCase());
  if (domains.length === 0) return "unknown";

  const domain = emailDomain(email);
  return domains.some((d) => domain === d || domain.endsWith(`.${d}`)) ? "match" : "mismatch";
}
