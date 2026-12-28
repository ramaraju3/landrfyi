"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { extractTextFromFile } from "../../lib/extractText";

const MAX_CHARS = 20000; // keep in sync with app/api/evaluate/route.js

const CATEGORY_LABELS = {
  skills: "Skills",
  experience: "Experience",
  seniority: "Seniority",
  domain: "Domain",
};

function scoreColor(score) {
  if (score >= 70) return "text-green-600";
  if (score >= 50) return "text-amber-500";
  return "text-red-500";
}

function barColor(score) {
  if (score >= 70) return "bg-green-500";
  if (score >= 50) return "bg-amber-400";
  return "bg-red-400";
}

export default function EvaluatePage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [fileError, setFileError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.replace("/login?next=/evaluate");
        return;
      }
      setSession(session);
      setCheckingAuth(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, [router]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    setFileError("");
    if (!file) return;
    try {
      const text = await extractTextFromFile(file);
      if (!text) {
        setFileError("Couldn't read text from that file. Please upload a PDF or Word file, or paste the text.");
        return;
      }
      setResumeText(text);
    } catch {
      setFileError("Couldn't read that file. Please paste the text instead.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ jobDescription, resumeText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) return (
    <main className="min-h-screen bg-white flex items-center justify-center">
      <p className="text-gray-400">Loading...</p>
    </main>
  );

  return (
    <main className="min-h-screen bg-white text-gray-900">
      <nav className="flex justify-between items-center px-8 py-6 max-w-6xl mx-auto border-b">
        <Link href="/" className="text-3xl font-bold text-indigo-600">landr.fyi</Link>
        <a href="/profile" className="text-sm text-gray-500 hover:text-indigo-600">{session?.user?.email}</a>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-4xl font-extrabold mb-2">Resume Match</h1>
        <p className="text-gray-500 mb-10">
          Paste a job description and your resume to see how well they match. We don&apos;t save what you enter. It&apos;s sent to Anthropic&apos;s AI to be scored (<a href="/legal#privacy" className="underline">details</a>).
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div>
            <label className="block font-semibold mb-2">Job description</label>
            <textarea
              rows={10}
              required
              maxLength={MAX_CHARS}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description here..."
              className="w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300 resize-none text-sm"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="font-semibold">Your resume</label>
              <label className="text-sm text-indigo-600 hover:underline cursor-pointer">
                Upload PDF or Word
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleFile}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={12}
              required
              maxLength={MAX_CHARS}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume here, or upload a file..."
              className="w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300 resize-none text-sm"
            />
            {fileError && <p className="text-red-500 text-sm mt-1">{fileError}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition disabled:opacity-50 self-start"
          >
            {loading ? "Evaluating... (this can take up to a minute)" : "Evaluate"}
          </button>

          {error && <p className="text-red-500">{error}</p>}
        </form>

        {result && (
          <section className="mt-12 border rounded-2xl p-8">
            <div className="flex items-baseline gap-3 mb-2">
              <span className={`text-6xl font-extrabold ${scoreColor(result.overall_score)}`}>{result.overall_score}</span>
              <span className="text-gray-400">/ 100 match</span>
            </div>
            <p className="text-gray-700 mb-8">{result.summary}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <div key={key}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{label}</span>
                    <span className="font-semibold">{result.category_scores[key]}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full">
                    <div className={`h-2 rounded-full ${barColor(result.category_scores[key])}`} style={{ width: `${result.category_scores[key]}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
              <div>
                <h3 className="font-bold mb-2">Matching skills</h3>
                <div className="flex flex-wrap gap-2">
                  {result.matched_skills.map((s) => (
                    <span key={s} className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full">{s}</span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-bold mb-2">Missing skills</h3>
                <div className="flex flex-wrap gap-2">
                  {result.missing_skills.map((s) => (
                    <span key={s} className="bg-red-100 text-red-700 text-xs px-2 py-1 rounded-full">{s}</span>
                  ))}
                </div>
              </div>
            </div>

            <h3 className="font-bold mb-2">Suggestions</h3>
            <ul className="list-disc pl-5 space-y-1 text-gray-700">
              {result.suggestions.map((s, i) => <li key={i}>{s}</li>)}
            </ul>

            <p className="text-xs text-gray-400 mt-8">
              This score is an AI estimate, not a hiring decision. Results can vary slightly between runs.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
