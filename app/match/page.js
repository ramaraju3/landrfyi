"use client";

import { useState } from "react";
import { extractTextFromFile } from "../../lib/extractText";

const STATUS = {
  met: { icon: "✓", label: "Met", cls: "text-green-700" },
  partial: { icon: "~", label: "Partly", cls: "text-amber-600" },
  missing: { icon: "✗", label: "Missing", cls: "text-red-600" },
};

export default function MatchPage() {
  const [jobUrl, setJobUrl] = useState("");
  const [jobText, setJobText] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [resumeText, setResumeText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleFile = async (file) => {
    if (!file) return;
    setError("");
    try {
      const text = await extractTextFromFile(file);
      if (text) setResumeText(text);
      else setError("Couldn't read text from that file. Upload a PDF or .docx, or paste your resume.");
    } catch {
      setError("Couldn't read that file. Paste your resume instead.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobUrl, jobText: showPaste ? jobText : "", resumeText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        if (data.needsPaste) setShowPaste(true);
      } else {
        setResult(data);
      }
    } catch {
      setError("Scoring is unavailable right now. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-white text-gray-900">
      <nav className="flex justify-between items-center px-8 py-6 max-w-6xl mx-auto border-b">
        <a href="/" className="text-3xl font-bold text-indigo-600">landr.fyi</a>
        <a href="/browse" className="text-sm text-gray-500 hover:text-indigo-600 transition">Browse Resumes</a>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-4xl font-extrabold mb-2">Match a job</h1>
        <p className="text-gray-500 mb-8">
          Paste a job link and your resume to see how well they line up, requirement by requirement.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="jobUrl" className="block text-sm font-medium mb-1">Job link</label>
            <input
              id="jobUrl"
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://boards.greenhouse.io/company/jobs/123"
              className="w-full border rounded-lg px-3 py-2"
            />
            <p className="text-xs text-gray-400 mt-1">
              Works with Greenhouse, Lever and Ashby links.{" "}
              <button type="button" onClick={() => setShowPaste(!showPaste)} className="text-indigo-600 underline">
                {showPaste ? "Use a link instead" : "Paste the job description instead"}
              </button>
            </p>
          </div>

          {showPaste && (
            <div>
              <label htmlFor="jobText" className="block text-sm font-medium mb-1">Job description</label>
              <textarea
                id="jobText"
                value={jobText}
                onChange={(e) => setJobText(e.target.value)}
                rows={8}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="resumeText" className="block text-sm font-medium mb-1">Your resume</label>
            <input
              type="file"
              accept=".pdf,.docx"
              aria-label="Upload resume"
              onChange={(e) => handleFile(e.target.files[0])}
              className="mb-2 text-sm"
            />
            <textarea
              id="resumeText"
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={10}
              placeholder="Or paste your resume here..."
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <p className="text-xs text-gray-400 mt-1">
              Your resume is sent to our AI provider to score it and is not saved.
            </p>
          </div>

          {error && <p role="alert" className="text-red-600 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading || !resumeText || (!jobUrl && !jobText)}
            className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {loading ? "Scoring..." : "Score my match"}
          </button>
        </form>

        {result && (
          <section className="mt-12" aria-label="Match result">
            <p className="text-sm text-gray-500">{result.title}</p>
            <p className="text-5xl font-extrabold mt-1" data-testid="match-score">{result.score}</p>
            <p className="text-gray-500 mb-6">{result.band} match</p>
            <ul className="space-y-3">
              {result.requirements.map((r) => (
                <li key={r.id} className="border rounded-lg p-3">
                  <p>
                    <span className={`font-bold ${STATUS[r.status].cls}`}>
                      {STATUS[r.status].icon} {STATUS[r.status].label}
                    </span>{" "}
                    <span className="text-gray-400 text-xs">{r.importance === "must" ? "Required" : "Nice to have"}</span>
                  </p>
                  <p className="mt-1">{r.text}</p>
                  {r.evidence && <p className="text-sm text-gray-500 mt-1">“{r.evidence}”</p>}
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-gray-500">
              Landed the job? <a href="/submit" className="text-indigo-600 underline">Share your anonymized resume</a>.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
