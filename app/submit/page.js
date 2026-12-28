"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { extractTextFromFile } from "../../lib/extractText";
import { redactSelection } from "../../lib/redact";
import { isPersonalEmail } from "../../lib/workEmail";
import { findPersonalDetails, redactPersonalDetails } from "../../lib/personalDetails";
import { nextShareDate, formatDate } from "../../lib/monthlyLimit";

const ACCEPTED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_CHARS = 10000;

function fileIcon(file) {
  if (!file) return "📄";
  if (file.type === "application/pdf") return "📕";
  return "📝";
}

export default function Submit() {
  const [mode, setMode] = useState("upload"); // "upload" | "paste"
  const [form, setForm] = useState({
    role: "",
    company_name: "",
    company_domain: "",
    industry: "",
    years_of_experience: "",
    year_hired: "",
    resume_text: "",
  });
  const [pasteText, setPasteText] = useState("");
  const [confirmedText, setConfirmedText] = useState(null); // the exact text the user confirmed is anonymized

  // Upload state
  const [file, setFile] = useState(null);
  const [extractedText, setExtractedText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [fileError, setFileError] = useState("");
  const [displayMode, setDisplayMode] = useState("text"); // "text" | "file" (a PDF built from the text)
  const [dragOver, setDragOver] = useState(false);

  const [editing, setEditing] = useState(null); // the saved resume, when opened with /submit?edit=ID
  const [savedId, setSavedId] = useState(null);
  const [nextDate, setNextDate] = useState(null); // set when they already shared one in the last 30 days
  const [loadError, setLoadError] = useState("");

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [workEmail, setWorkEmail] = useState("");

  const [verificationSent, setVerificationSent] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [anonymizing, setAnonymizing] = useState(false);
  const [showAnonymizePreview, setShowAnonymizePreview] = useState(false);
  const [anonymizedPreview, setAnonymizedPreview] = useState("");
  const [redactHistory, setRedactHistory] = useState([]); // earlier versions, for Undo
  const previewRef = useRef(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [maxYear, setMaxYear] = useState(); // set in the browser: this page is pre-rendered at deploy time
  const fileInputRef = useRef(null);

  useEffect(() => {
    const getUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setCurrentUser(session.user);
        const editId = new URLSearchParams(window.location.search).get("edit");
        const { data: mine, error } = await supabase.rpc("my_resumes");
        if (error) {
          setLoadError("Couldn't load your resumes. Please refresh the page.");
        } else if (editId) {
          const saved = mine.find((r) => String(r.id) === editId);
          if (saved) {
            setEditing(saved);
            setForm((f) => Object.fromEntries(Object.keys(f).map((key) => [key, saved[key] ?? ""])));
            setPasteText(saved.resume_text ?? "");
            setMode("paste");
            setDisplayMode(saved.display_mode === "file" ? "file" : "text");
          } else {
            setLoadError("We couldn't find that resume in your account.");
          }
        } else {
          setNextDate(nextShareDate(mine));
        }
      }
      setAuthChecked(true);
      setMaxYear(new Date().getFullYear());
    };
    getUser();
  }, []);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const clearFile = useCallback(() => {
    setFile(null);
    setExtractedText("");
    setFileError("");
    setDisplayMode("text");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const handleFile = useCallback(async (selected) => {
    setFileError("");
    if (!ACCEPTED_MIME_TYPES.has(selected.type)) {
      setFileError(
        selected.type.startsWith("image/")
          ? "Images can't be anonymized. Please upload a PDF or Word file, or paste the text."
          : "Unsupported file type. Please upload a PDF or Word doc (.docx)."
      );
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setFileError("File too large. Maximum size is 10 MB.");
      return;
    }

    setFile(selected);
    setExtractedText("");

    setExtracting(true);
    try {
      const text = await extractTextFromFile(selected);
      if (text) {
        setExtractedText(text);
        setDisplayMode("text");
      } else {
        // e.g. a scanned PDF: nothing to anonymize, so don't accept it.
        setFile(null);
        setFileError("Couldn't find any text in that file (it may be a scan). Please paste the text instead.");
      }
    } catch {
      setFile(null);
      setFileError("Couldn't read that file. Please paste the text instead.");
    } finally {
      setExtracting(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      const dropped = e.dataTransfer.files[0];
      if (dropped) handleFile(dropped);
    },
    [handleFile]
  );

  const handleAnonymize = async () => {
    if (!activeText) return;
    setAnonymizing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/anonymize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session && { Authorization: `Bearer ${session.access_token}` }),
        },
        body: JSON.stringify({ resumeText: activeText }),
      });
      const data = await res.json();

      if (data.anonymized) {
        setAnonymizedPreview(data.anonymized);
        setRedactHistory([]);
        setShowAnonymizePreview(true);
      } else {
        alert(data.error || "Anonymization failed. Please try again.");
      }
    } catch (err) {
      console.error(err);
      alert("Anonymization temporarily unavailable. Please try again in a moment.");
    }
    setAnonymizing(false);
  };

  const handleRedact = () => {
    const { selectionStart, selectionEnd } = previewRef.current;
    const redacted = redactSelection(anonymizedPreview, selectionStart, selectionEnd);
    if (redacted === anonymizedPreview) return;
    setRedactHistory([...redactHistory, anonymizedPreview]);
    setAnonymizedPreview(redacted);
  };

  const undoRedact = () => {
    setAnonymizedPreview(redactHistory[redactHistory.length - 1]);
    setRedactHistory(redactHistory.slice(0, -1));
  };

  const acceptAnonymized = () => {
    setForm(f => ({ ...f, resume_text: anonymizedPreview }));
    setPasteText(anonymizedPreview);
    if (typeof setExtractedText === "function") setExtractedText(anonymizedPreview);
    setShowAnonymizePreview(false);
  };

  const rejectAnonymized = () => {
    setShowAnonymizePreview(false);
    setAnonymizedPreview("");
  };

  const activeText = mode === "paste" ? pasteText : extractedText;
  const overLimit = activeText.length > MAX_CHARS;
  const underMin = activeText.length < 200;
  const personalDetails = findPersonalDetails(activeText);
  const confirmed = confirmedText === activeText; // any later edit unticks the box

  const lengthLabel = () => {
    if (underMin)
      return `Minimum 200 characters (${200 - activeText.length} more needed)`;
    if (overLimit)
      return `Too long — reduce by ${activeText.length - MAX_CHARS} characters`;
    if (activeText.length < 1000) return "✓ Good";
    if (activeText.length < 2500) return "✓ Great";
    return "✓ Perfect";
  };

  const lengthColor = underMin
    ? "text-red-400"
    : overLimit
    ? "text-red-500 font-medium"
    : "text-green-600";

  const keepsBadge =
    editing?.verified && editing.company_name.trim().toLowerCase() === form.company_name.trim().toLowerCase();

  const isSubmitDisabled =
    loading ||
    extracting ||
    underMin ||
    overLimit ||
    personalDetails.length > 0 ||
    !confirmed;

  // Returns "" on success, or the reason it failed.
  const requestVerification = async (body) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ workEmail, ...body }),
    }).catch(() => null);
    if (res?.ok) return "";
    const data = await res?.json().catch(() => null);
    return data?.error || "We couldn't send the verification email.";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (underMin) {
      alert("Please add more detail — minimum 200 characters.");
      return;
    }
    setLoading(true);

    if (workEmail && !keepsBadge && isPersonalEmail(workEmail)) {
      alert("Please use a work email address for verification.");
      setLoading(false);
      return;
    }

    if (workEmail && !keepsBadge) {
      const problem = await requestVerification({ companyName: form.company_name, checkOnly: true });
      if (problem) {
        alert(`${problem}\n\nFix it, or clear the Work Email field to save without a badge.`);
        setLoading(false);
        return;
      }
    }

    // The file they picked is never uploaded: it still has their personal details.
    // "Show as PDF" is built on the server from this final text.
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/resume/save", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ ...form, resume_text: activeText, display_mode: displayMode, resumeId: editing?.id }),
    }).catch(() => null);
    const saved = await res?.json().catch(() => null);

    if (res?.ok) {
      if (workEmail && !keepsBadge) {
        const problem = await requestVerification({ resumeId: saved.id });
        setVerificationSent(!problem);
        setVerifyError(problem);
      }
      setSavedId(saved.id);
      setSubmitted(true);
    } else alert(saved?.error || "Something went wrong, please try again.");

    setLoading(false);
  };

  // ─── Shared meta fields ───────────────────────────────────────────────────

  const metaFields = (
    <>
      <div>
        <label className="block text-sm font-medium mb-1">Role Title</label>
        <input
          type="text"
          name="role"
          required
          placeholder="e.g. Senior Product Manager"
          value={form.role}
          onChange={handleChange}
          className="w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300"
        />
      </div>

      {/* Work Email */}
      {keepsBadge ? (
        <p className="bg-green-50 text-green-800 text-sm rounded-xl px-4 py-3">✅ Verified at {editing.company_name}. Changing the company removes the badge.</p>
      ) : (
      <div>
        <label className="block text-sm font-medium mb-1">Work Email <span className="text-gray-400 font-normal">(optional — for verified badge)</span></label>
        <input
          type="email"
          placeholder="yourname@company.com"
          value={workEmail}
          onChange={(e) => setWorkEmail(e.target.value)}
          className={`w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300 ${workEmail && isPersonalEmail(workEmail) ? "border-red-300 focus:ring-red-200" : ""}`}
        />
        {workEmail && isPersonalEmail(workEmail) ? (
          <p className="text-xs text-red-400 mt-1">⚠️ Please use your work email, not a personal one. This is used for verification only and won&apos;t be shown publicly.</p>
        ) : (
          <p className="text-xs text-gray-400 mt-1">Must be your email at the company below. We&apos;ll send a one-time link, and never show your email publicly.</p>
        )}
      </div>
      )}

      {/* Company Name */}
      <div>
        <label className="block text-sm font-medium mb-1">Company</label>
        <div className="relative flex items-center gap-3">
          {form.company_domain && (
            <img
              src={`https://www.google.com/s2/favicons?domain=${form.company_domain}&sz=64`}
              alt={form.company_name}
              className="w-8 h-8 rounded-md object-contain border"
              onError={(e) => e.target.style.display = "none"}
            />
          )}
          <input
            type="text"
            name="company_name"
            required
            placeholder="e.g. Google, Microsoft, McKinsey"
            value={form.company_name}
            onChange={async (e) => {
              const name = e.target.value;
              setForm(f => ({ ...f, company_name: name, company_domain: "" }));
              if (name.length > 2) {
                try {
                  const res = await fetch(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(name)}`);
                  const data = await res.json();
                  if (data && data[0]) {
                    const domain = data[0].domain;
                    setForm(f => ({ ...f, company_domain: domain }));
                  }
                } catch (err) {
                  console.error(err);
                }
              }
            }}
            className="flex-1 border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>
        {form.company_domain && (
          <p className="text-xs text-gray-400 mt-1">✓ Found: {form.company_domain}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Industry</label>
        <select
          name="industry"
          required
          value={form.industry}
          onChange={handleChange}
          className="w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300"
        >
          <option value="">Select industry</option>
          <option value="Tech">Tech</option>
          <option value="Finance">Finance</option>
          <option value="Consulting">Consulting</option>
          <option value="Healthcare">Healthcare</option>
          <option value="Marketing">Marketing</option>
          <option value="Sales">Sales</option>
          <option value="Legal">Legal</option>
          <option value="Education">Education</option>
          <option value="Government">Government</option>
          <option value="Nonprofit">Nonprofit</option>
          <option value="Real Estate">Real Estate</option>
          <option value="Manufacturing">Manufacturing</option>
          <option value="Retail">Retail</option>
          <option value="Media">Media</option>
          <option value="Other">Other</option>
        </select>
      </div>

      <div className="flex gap-4">
        <div className="flex-1">
          <label className="block text-sm font-medium mb-1">
            Years of Experience
          </label>
          <input
            type="number"
            name="years_of_experience"
            required
            min="0"
            max="40"
            placeholder="e.g. 6"
            value={form.years_of_experience}
            onChange={handleChange}
            className="w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium mb-1">Year Hired</label>
          <input
            type="number"
            name="year_hired"
            required
            min="2015"
            max={maxYear}
            placeholder="e.g. 2024"
            value={form.year_hired}
            onChange={handleChange}
            className="w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>
      </div>
    </>
  );

  return (
    <main className="min-h-screen bg-white text-gray-900">
      {/* Nav */}
      <nav className="flex justify-between items-center px-8 py-6 max-w-6xl mx-auto border-b">
        <Link href="/" className="text-3xl font-bold text-indigo-600">
          landr.fyi
        </Link>
        <a
          href="/browse"
          className="text-sm text-gray-500 hover:text-indigo-600 transition"
        >
          Browse Resumes
        </a>
      </nav>

      <div className="max-w-2xl mx-auto px-6 py-12">
        <h1 className="text-4xl font-extrabold mb-2">{editing ? "Edit Your Resume" : "Share Your Resume"}</h1>
        <p className="text-gray-500 mb-10">
          You landed the job — help others do the same. Remove your name,
          contact info, and any identifying details before submitting.
        </p>

        {submitted ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold mb-2">{editing ? "Your changes are saved" : "Thank you for contributing!"}</h2>
            <p className="text-gray-500 mb-6">Your resume will help others land their dream job.</p>
            {verificationSent && (
              <p className="text-indigo-600 font-medium mb-6">📧 Verification email sent to {workEmail} — click the link to get your verified badge.</p>
            )}
            {verifyError && (
              <p className="text-amber-600 font-medium mb-6">Your resume was saved, but without a badge: {verifyError}</p>
            )}
            <a
              href={`/resume/${savedId}`}
              className="bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition"
            >
              See Your Resume
            </a>
          </div>
        ) : !authChecked ? (
          <p className="text-gray-400">Loading...</p>
        ) : !currentUser ? (
          <div className="bg-indigo-50 rounded-2xl p-8 text-center">
            <h2 className="text-xl font-bold mb-2">Sign in to share your resume</h2>
            <p className="text-gray-600 mb-6">It&apos;s free and takes one email link. Your email is never shown, and you can edit or delete your resume at any time.</p>
            <a href="/login?next=/submit" className="inline-block bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition">Sign in</a>
          </div>
        ) : loadError ? (
          <p className="text-red-500">{loadError}</p>
        ) : nextDate ? (
          <div className="bg-indigo-50 rounded-2xl p-8 text-center">
            <h2 className="text-xl font-bold mb-2">You&apos;ve already shared a resume this month</h2>
            <p className="text-gray-600 mb-6">You can share one every 30 days, so your next one can go up on {formatDate(nextDate)}. Until then, you can edit or delete your current one.</p>
            <a href="/profile" className="inline-block bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition">Go to my profile</a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {metaFields}

            {/* ── Resume section ── */}
            <div>
              <label className="block text-sm font-medium mb-2">
                Anonymized Resume
              </label>

              {/* Mode toggle */}
              <div className="flex border rounded-xl overflow-hidden mb-4">
                <button
                  type="button"
                  onClick={() => setMode("upload")}
                  className={`flex-1 py-2.5 text-sm font-medium transition ${
                    mode === "upload"
                      ? "bg-indigo-600 text-white"
                      : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setMode("paste")}
                  className={`flex-1 py-2.5 text-sm font-medium transition ${
                    mode === "paste"
                      ? "bg-indigo-600 text-white"
                      : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  Paste Text
                </button>
              </div>

              {/* ── Upload mode ── */}
              {mode === "upload" && (
                <div>
                  {!file ? (
                    <>
                      <div
                        onDrop={handleDrop}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition select-none ${
                          dragOver
                            ? "border-indigo-400 bg-indigo-50"
                            : "border-gray-200 hover:border-indigo-300 hover:bg-gray-50"
                        }`}
                      >
                        <div className="text-4xl mb-3">📄</div>
                        <p className="text-sm font-medium text-gray-700">
                          Drop your resume here or{" "}
                          <span className="text-indigo-600">click to browse</span>
                        </p>
                        <p className="text-xs text-gray-400 mt-1.5">
                          PDF or Word (.docx) — up to 10 MB
                        </p>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        className="hidden"
                        accept=".pdf,.docx"
                        onChange={(e) =>
                          e.target.files[0] && handleFile(e.target.files[0])
                        }
                      />
                      {fileError && (
                        <p className="text-sm text-red-500 mt-2">{fileError}</p>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {/* File chip */}
                      <div className="flex items-center gap-3 border rounded-xl px-4 py-3">
                        <span className="text-xl">{fileIcon(file)}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {file.name}
                          </p>
                          <p className="text-xs text-gray-400">
                            {(file.size / 1024).toFixed(0)} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={clearFile}
                          className="text-xs text-gray-400 hover:text-red-500 transition"
                        >
                          Remove
                        </button>
                      </div>

                      {/* Extracting spinner */}
                      {extracting && (
                        <p className="text-sm text-gray-400 text-center py-2">
                          Extracting text…
                        </p>
                      )}

                      {/* fileError after extraction */}
                      {!extracting && fileError && (
                        <p className="text-sm text-orange-500">{fileError}</p>
                      )}

                      {/* Extracted text (editable) */}
                      {!extracting && (
                        <div>
                          <p className="text-xs text-gray-400 mb-1.5">
                            Extracted text — you can edit before submitting
                          </p>
                          <textarea
                            rows={10}
                            value={extractedText}
                            onChange={(e) => setExtractedText(e.target.value)}
                            className={`w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 resize-none text-sm ${
                              overLimit
                                ? "border-red-400 focus:ring-red-300"
                                : "focus:ring-indigo-300"
                            }`}
                          />
                          <div className="flex justify-between text-xs mt-1">
                            <span className={lengthColor}>{lengthLabel()}</span>
                            <span
                              className={
                                overLimit
                                  ? "text-red-500 font-medium"
                                  : "text-gray-400"
                              }
                            >
                              {extractedText.length} / {MAX_CHARS}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Anonymize uploaded file text */}
                      {file && (extractedText || form.resume_text) && !extracting && (
                        <div className="flex justify-between items-center bg-gray-50 rounded-xl px-4 py-3">
                          <div>
                            <p className="text-sm font-medium text-gray-700">Text extracted successfully</p>
                            <p className="text-xs text-gray-400 mt-0.5">Anonymize before displaying as text</p>
                          </div>
                          <button
                            type="button"
                            onClick={handleAnonymize}
                            disabled={anonymizing}
                            className={`ml-4 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                              anonymizing
                                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                                : "bg-indigo-600 text-white hover:bg-indigo-700"
                            }`}
                          >
                            {anonymizing ? "Anonymizing..." : "✨ Anonymize with AI"}
                          </button>
                        </div>
                      )}

                    </div>
                  )}
                </div>
              )}

              {/* ── Paste mode ── */}
              {mode === "paste" && (
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <p className="text-xs text-gray-400">Paste your resume then click Anonymize to remove all personal info automatically.</p>
                    <button
                      type="button"
                      onClick={handleAnonymize}
                      disabled={!pasteText || anonymizing}
                      className={`ml-4 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                        !pasteText || anonymizing
                          ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                          : "bg-indigo-600 text-white hover:bg-indigo-700"
                      }`}
                    >
                      {anonymizing ? "Anonymizing..." : "✨ Anonymize with AI"}
                    </button>
                  </div>
                  <textarea
                    name="resume_text"
                    required
                    rows={12}
                    placeholder="Paste your anonymized resume here..."
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    className={`w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 resize-none ${
                      overLimit
                        ? "border-red-400 focus:ring-red-300"
                        : "focus:ring-indigo-300"
                    }`}
                  />
                  <div className="flex justify-between text-xs mt-1">
                    <span className={lengthColor}>{lengthLabel()}</span>
                    <span
                      className={
                        overLimit ? "text-red-500 font-medium" : "text-gray-400"
                      }
                    >
                      {pasteText.length} / {MAX_CHARS}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Contact details still in the text */}
            {personalDetails.length > 0 && !extracting && (
              <div className="bg-amber-50 text-amber-900 text-sm rounded-xl px-4 py-3">
                <p className="font-semibold">Remove these before submitting. They would be public:</p>
                <ul className="list-disc ml-5 my-2 break-all">
                  {personalDetails.slice(0, 10).map((d, i) => <li key={i}>{d.label}: {d.text}</li>)}
                  {personalDetails.length > 10 && <li>and {personalDetails.length - 10} more</li>}
                </ul>
                <button
                  type="button"
                  onClick={() => (mode === "paste" ? setPasteText : setExtractedText)(redactPersonalDetails(activeText))}
                  className="bg-amber-600 text-white px-4 py-2 rounded-full text-xs font-semibold hover:bg-amber-700 transition"
                >
                  Redact all
                </button>
                <p className="text-xs mt-2">We can&apos;t detect names or street addresses, so please check for those yourself.</p>
              </div>
            )}

            {/* Display preference */}
            {activeText && !extracting && (
              <div>
                <label className="block text-sm font-medium mb-2">How should this be displayed?</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDisplayMode("file")}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition ${displayMode === "file" ? "bg-indigo-600 text-white" : "border text-gray-500 hover:border-indigo-300"}`}
                  >
                    📄 Show as PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayMode("text")}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition ${displayMode === "text" ? "bg-indigo-600 text-white" : "border text-gray-500 hover:border-indigo-300"}`}
                  >
                    📝 Show as text only
                  </button>
                </div>
                <p className="text-xs text-gray-400 mt-2">Your original file is never uploaded. A PDF is made from the text above, so its layout will be simple.</p>
              </div>
            )}

            <label className="flex items-start gap-3 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(e) => setConfirmedText(e.target.checked ? activeText : null)}
                className="mt-0.5 w-4 h-4 accent-indigo-600"
              />
              <span>
                I&apos;ve checked that personal details (name, contact info, links) are removed. This resume will be public.
                I&apos;m at least 16 and agree to the <a href="/legal" target="_blank" className="text-indigo-600 underline">Terms &amp; Privacy Policy</a>.
              </span>
            </label>

            <button
              type="submit"
              disabled={isSubmitDisabled}
              className="bg-indigo-600 text-white px-6 py-4 rounded-full font-semibold hover:bg-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Saving…" : editing ? "Save Changes" : "Submit Resume"}
            </button>
          </form>
        )}
      </div>
      {showAnonymizePreview && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col">
            <div className="px-6 py-4 border-b flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold">Review Anonymized Resume</h2>
                <p className="text-gray-400 text-sm mt-0.5">AI can miss things. Select anything personal that&apos;s left and click Redact, or edit the text directly.</p>
              </div>
              <button onClick={rejectAnonymized} className="text-gray-400 hover:text-gray-600 text-2xl font-light">×</button>
            </div>
            <div className="px-6 py-4 overflow-y-auto flex-1">
              <textarea
                ref={previewRef}
                aria-label="Anonymized resume"
                value={anonymizedPreview}
                onChange={(e) => {
                  setAnonymizedPreview(e.target.value);
                  setRedactHistory([]);
                }}
                className="w-full h-[45vh] border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300 resize-none text-sm text-gray-700 leading-relaxed"
              />
            </div>
            <div className="px-6 py-4 border-t flex flex-wrap gap-3 justify-end">
              <button
                onClick={handleRedact}
                className="px-5 py-2 rounded-full bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 transition"
              >
                Redact selected
              </button>
              <button
                onClick={undoRedact}
                disabled={redactHistory.length === 0}
                className="mr-auto px-5 py-2 rounded-full border text-gray-500 text-sm font-medium hover:border-gray-400 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Undo
              </button>
              <button
                onClick={rejectAnonymized}
                className="px-5 py-2 rounded-full border text-gray-500 text-sm font-medium hover:border-gray-400 transition"
              >
                Cancel
              </button>
              <button
                onClick={acceptAnonymized}
                className="px-5 py-2 rounded-full bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
              >
                ✅ Looks good, use this
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
