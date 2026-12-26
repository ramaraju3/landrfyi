import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJobUrl, htmlToText, computeScore } from "../lib/match/core.js";

test("maps supported job links to their public APIs", () => {
  assert.equal(
    parseJobUrl("https://boards.greenhouse.io/acme/jobs/123").apiUrl,
    "https://boards-api.greenhouse.io/v1/boards/acme/jobs/123"
  );
  assert.equal(
    parseJobUrl("https://jobs.lever.co/acme/1b2c-3d/apply").apiUrl,
    "https://api.lever.co/v0/postings/acme/1b2c-3d?mode=json"
  );
  assert.equal(parseJobUrl("https://jobs.ashbyhq.com/acme/9f8e").jobPath, "/acme/9f8e");
});

test("rejects links it should never fetch", () => {
  for (const url of [
    "http://boards.greenhouse.io/acme/jobs/123",
    "https://169.254.169.254/latest/meta-data",
    "https://boards.greenhouse.io.evil.com/acme/jobs/1",
    "https://www.linkedin.com/jobs/view/123",
    "https://jobs.lever.co/acme/%2e%2e/admin",
    "not a url",
  ]) {
    assert.equal(parseJobUrl(url), null, url);
  }
});

test("turns Greenhouse's escaped HTML into text", () => {
  assert.equal(
    htmlToText("&lt;p&gt;Python &amp;amp; SQL&lt;/p&gt;&lt;ul&gt;&lt;li&gt;5 years&lt;/li&gt;&lt;/ul&gt;"),
    "Python & SQL\n- 5 years"
  );
});

test("scores from verdicts: must-haves weigh 80%, nice-to-haves 20%", () => {
  const reqs = [
    { id: "r1", importance: "must" },
    { id: "r2", importance: "must" },
    { id: "r3", importance: "nice" },
  ];
  assert.deepEqual(
    computeScore(reqs, [
      { id: "r1", status: "met" },
      { id: "r2", status: "met" },
      { id: "r3", status: "met" },
    ]),
    { score: 100, band: "strong" }
  );
  // must: (1 + 0.5) / 2 = 0.75, nice: 0 -> 0.6
  assert.deepEqual(
    computeScore(reqs, [
      { id: "r1", status: "met" },
      { id: "r2", status: "partial" },
      { id: "r3", status: "missing" },
    ]),
    { score: 60, band: "partial" }
  );
  // a requirement the model skipped counts as missing
  assert.deepEqual(computeScore(reqs, []), { score: 0, band: "weak" });
});

test("uses whichever group exists when the other is empty", () => {
  assert.equal(computeScore([{ id: "r1", importance: "nice" }], [{ id: "r1", status: "partial" }]).score, 50);
  assert.deepEqual(computeScore([], []), { score: 0, band: "weak" });
});
