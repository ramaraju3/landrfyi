// Golden-set eval for the job-match score.
// Each pair in pairs.json is a job and a resume, labeled strong, partial or weak by a person.
// Usage (calls the Anthropic API, so it costs money):
//   ANTHROPIC_API_KEY=... node evals/match/run.mjs [--repeat 3]
// Checks:
//   band accuracy  - share of runs where the score's band equals the label
//   rank agreement - share of pairs with different labels that the scores order correctly
//   spread         - largest score change across repeats of the same pair (stability)
import { readFileSync } from "node:fs";
import { computeScore } from "../../lib/match/core.js";
import { extractRequirements, assessResume } from "../../lib/match/llm.js";

const RANK = { weak: 0, partial: 1, strong: 2 };
const repeatArg = process.argv.indexOf("--repeat");
const repeat = repeatArg > -1 ? Number(process.argv[repeatArg + 1]) : 1;
const pairs = JSON.parse(readFileSync(new URL("./pairs.json", import.meta.url), "utf8"));

const results = [];
for (const pair of pairs) {
  const scores = [];
  let bandHits = 0;
  for (let i = 0; i < repeat; i++) {
    const { requirements } = await extractRequirements(pair.job);
    const assessments = await assessResume(requirements, pair.resume);
    const { score, band } = computeScore(requirements, assessments);
    scores.push(score);
    if (band === pair.label) bandHits++;
  }
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  results.push({ ...pair, mean, scores, bandHits, spread: Math.max(...scores) - Math.min(...scores) });
  console.log(`${pair.id.padEnd(16)} label=${pair.label.padEnd(8)} scores=${scores.join(",")}`);
}

let ordered = 0;
let comparable = 0;
for (const a of results) {
  for (const b of results) {
    if (RANK[a.label] > RANK[b.label]) {
      comparable++;
      if (a.mean > b.mean) ordered++;
    }
  }
}
const bandAccuracy = results.reduce((s, r) => s + r.bandHits, 0) / (results.length * repeat);
console.log(`\nband accuracy:  ${(bandAccuracy * 100).toFixed(0)}%`);
console.log(`rank agreement: ${((ordered / comparable) * 100).toFixed(0)}% (${ordered}/${comparable})`);
console.log(`max spread:     ${Math.max(...results.map((r) => r.spread))} points`);
