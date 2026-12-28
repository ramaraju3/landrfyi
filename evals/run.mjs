// Checks the AI features against evals/cases.mjs. Run it after changing a prompt or model:
//   npm run evals                 every case, 3 times each (AI answers vary)
//   npm run evals -- either/or    only cases whose name contains "either/or"
//   npm run evals -- --runs=1     quicker and cheaper
// Makes real, paid Anthropic calls with the key in .env.local. It runs the site's own API code, with
// stand-ins for Supabase, so it never touches the database or anyone's usage limits.
import { registerHooks } from "node:module";
import { ANONYMIZE, MATCH } from "./cases.mjs";

const args = process.argv.slice(2);
const RUNS = Number(args.find((a) => a.startsWith("--runs="))?.slice(7) ?? 3);
const filter = args.find((a) => !a.startsWith("--"))?.toLowerCase() ?? "";
const AT_ONCE = 10;
const PRICE = { input: 2, output: 10 }; // Claude Sonnet 5.5, $ per million tokens

if (!Number.isInteger(RUNS) || RUNS < 1) {
  console.error("--runs must be a whole number, 1 or more.");
  process.exit(1);
}
if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY is missing from .env.local.");
  process.exit(1);
}

const FAKE_SUPABASE = `export const createClient = () => ({
  auth: { getUser: async () => ({ data: { user: { id: "evals" } }, error: null }) },
  rpc: async () => ({ data: true, error: null }),
});`;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@supabase/supabase-js") return { url: "evals:supabase", shortCircuit: true };
    try {
      return next(specifier, context);
    } catch (error) {
      // Next.js allows imports without ".js"; Node doesn't.
      if (/^(\.|next\/)/.test(specifier)) return next(`${specifier}.js`, context);
      throw error;
    }
  },
  load(url, context, next) {
    if (url === "evals:supabase") return { format: "module", source: FAKE_SUPABASE, shortCircuit: true };
    return next(url, context);
  },
});

// Adds up tokens for the cost line.
const tokens = { input: 0, output: 0 };
const realFetch = globalThis.fetch;
globalThis.fetch = async (...request) => {
  const response = await realFetch(...request);
  const usage = (await response.clone().json().catch(() => null))?.usage;
  tokens.input += usage?.input_tokens ?? 0;
  tokens.output += usage?.output_tokens ?? 0;
  return response;
};

const { POST: anonymize } = await import("../app/api/anonymize/route.js");
const { POST: evaluate } = await import("../app/api/evaluate/route.js");

async function call(route, body) {
  const response = await route(
    new Request("http://localhost/", { method: "POST", headers: { Authorization: "Bearer evals" }, body: JSON.stringify(body) })
  );
  return { status: response.status, data: await response.json() };
}

const has = (text, word) => text.toLowerCase().includes(word.toLowerCase());

// Each check returns a list of what went wrong. Empty means it passed.
async function checkAnonymize(c) {
  const { status, data } = await call(anonymize, { resumeText: c.text });
  if (status !== 200) return [`error ${status}: ${data.error}`];
  const left = c.removed.filter((word) => has(data.anonymized, word));
  const lost = c.kept.filter((word) => !has(data.anonymized, word));
  return [left.length && `still shows: ${left.join(", ")}`, lost.length && `lost: ${lost.join(", ")}`].filter(Boolean);
}

async function checkMatch(c) {
  const { status, data } = await call(evaluate, { jobDescription: c.job, resumeText: c.resume });
  if (c.problem) return status === 422 && has(data.error, c.problem) ? [] : [`expected "${c.problem}", got ${data.error ?? `a score of ${data.overall_score}`}`];
  if (status !== 200) return [`error ${status}: ${data.error}`];
  const wrong = [];
  const [min, max] = c.score;
  if (data.overall_score < min || data.overall_score > max) wrong.push(`score ${data.overall_score}, expected ${min}-${max}`);
  for (const word of c.missing ?? []) {
    if (!data.missing_skills.some((s) => has(s, word))) wrong.push(`"${word}" not listed as missing`);
  }
  for (const skill of data.missing_skills) {
    if (c.notMissing?.some((word) => has(skill, word))) wrong.push(`wrongly listed as missing: "${skill}"`);
  }
  return wrong;
}

const cases = [
  ...ANONYMIZE.map((c) => ({ name: `Anonymize: ${c.name}`, check: () => checkAnonymize(c), results: [] })),
  ...MATCH.map((c) => ({ name: `Resume Match: ${c.name}`, check: () => checkMatch(c), results: [] })),
].filter((c) => c.name.toLowerCase().includes(filter));
if (cases.length === 0) {
  console.error(`No case name contains "${filter}".`);
  process.exit(1);
}

const queue = Array.from({ length: RUNS }, () => cases).flat();
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    while (queue.length > 0) {
      const c = queue.shift();
      c.results.push(await c.check().catch((error) => [`crashed: ${error.message}`]));
    }
  })
);

for (const c of cases) {
  const passed = c.results.filter((wrong) => wrong.length === 0).length;
  console.log(`${passed === RUNS ? "pass" : "FAIL"}  ${passed}/${RUNS}  ${c.name}`);
  for (const wrong of new Set(c.results.flat())) console.log(`             ${wrong}`);
}
const failed = cases.filter((c) => c.results.some((wrong) => wrong.length > 0)).length;
const cost = (tokens.input * PRICE.input + tokens.output * PRICE.output) / 1e6;
console.log(`\n${cases.length - failed} of ${cases.length} cases passed. About $${cost.toFixed(2)} of AI use.`);
process.exitCode = failed ? 1 : 0;
