// Server only: caps how often the features that cost money or send email can be used.
import { createHmac } from "crypto";
import { createClient } from "@supabase/supabase-js";

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

// [max uses, per seconds]. "site" is everyone together, as a ceiling on the total cost.
const LIMITS = {
  ai: { each: [20, DAY], site: [200, DAY] },
  chat: { each: [30, DAY], site: [200, DAY] },
  contact: { each: [5, HOUR], site: [100, DAY] }, // Brevo's free plan sends 300 emails a day
  submit: { each: [20, DAY], site: [200, DAY] }, // includes edits; new resumes are also limited to one a month
  verify: { each: [20, DAY], site: [150, DAY] },
};

let supabase;
const getSupabase = () =>
  (supabase ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

// Identifies a visitor who isn't logged in, without storing their IP address itself.
export function visitorId(request) {
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY).update(ip).digest("hex").slice(0, 32);
}

// Counts one use. Returns null if it's allowed, or { error, status } to send back.
export async function checkLimit(feature, who) {
  const { each, site } = LIMITS[feature];
  // The person's own limit comes first, so someone who is blocked can't use up the site's total.
  for (const [key, [max, seconds], error] of [
    [`${feature}:${who}`, each, "You've reached the limit for now. Please try again later."],
    [`${feature}:site`, site, "This feature is very busy today. Please try again tomorrow."],
  ]) {
    const { data: allowed, error: dbError } = await getSupabase().rpc("use_rate_limit", {
      p_key: key,
      p_max: max,
      p_seconds: seconds,
    });
    if (dbError) {
      console.error("Rate limit error:", dbError.message);
      return { error: "Temporarily unavailable. Please try again in a moment.", status: 503 };
    }
    if (!allowed) return { error, status: 429 };
  }
  return null;
}
