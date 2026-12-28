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

// The chatbot pauses for someone who keeps sending messages it can't help with:
// STRIKES of them within PAUSE_MS, and the pause ends PAUSE_MS after the last one.
const STRIKES = 5;
const PAUSE_MS = 10 * 60 * 1000;
const strikeKey = (userId) => `ask-strike:${userId}`;

// Returns { minutesLeft, lastChance }. minutesLeft is 0 if they aren't paused.
export async function checkPause(userId) {
  const { data, error } = await getSupabase()
    .from("rate_limits")
    .select("window_start")
    .eq("key", strikeKey(userId))
    .order("window_start", { ascending: false })
    .limit(STRIKES);
  if (error) console.error("Pause check error:", error.message);
  const times = (data ?? []).map((row) => new Date(row.window_start).getTime());
  const now = Date.now();
  const paused = times.length === STRIKES && times[0] - times[STRIKES - 1] < PAUSE_MS && now - times[0] < PAUSE_MS;
  return {
    minutesLeft: paused ? Math.ceil((times[0] + PAUSE_MS - now) / 60000) : 0,
    lastChance: times.filter((time) => now - time < PAUSE_MS).length === STRIKES - 2, // this message would be the one before the last
  };
}

// Old strikes are deleted with the other counts, by use_rate_limit.
export async function addStrike(userId) {
  const { error } = await getSupabase()
    .from("rate_limits")
    .insert({ key: strikeKey(userId), window_start: new Date().toISOString(), uses: 1 });
  if (error) console.error("Strike error:", error.message);
}
