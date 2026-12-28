"use client";

import { useState } from "react";
import Link from "next/link";
import { CONTACT_TOPICS } from "../../lib/contactTopics";

const EMPTY = { topic: "", name: "", email: "", message: "" };

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok) setSent(true);
    else setError(data?.error || "We couldn't send your message. Please try again.");
    setLoading(false);
  };

  const field = "w-full border px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-300";

  return (
    <main className="min-h-screen bg-white text-gray-900">
      <nav className="flex justify-between items-center px-8 py-6 max-w-6xl mx-auto border-b">
        <Link href="/" className="text-3xl font-bold text-indigo-600">landr.fyi</Link>
        <a href="/browse" className="text-sm text-gray-500 hover:text-indigo-600 transition">Browse Resumes</a>
      </nav>

      <div className="max-w-xl mx-auto px-6 py-16">
        <h1 className="text-4xl font-extrabold mb-2">Contact us</h1>
        {sent ? (
          <p className="text-green-700 font-medium mt-6">Your message was sent. If it needs an answer, we&apos;ll reply to {form.email}. Please check your spam folder too.</p>
        ) : (
          <>
            <p className="text-gray-500 mb-8">Ask a question, request a removal, or report a problem. We&apos;ll reply by email, so please check your spam folder too.</p>
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <label className="text-sm font-medium">
                What is this about?
                <select name="topic" required value={form.topic} onChange={handleChange} className={`${field} mt-1`}>
                  <option value="">Select a topic</option>
                  {CONTACT_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium">
                Name <span className="text-gray-400 font-normal">(optional)</span>
                <input name="name" maxLength={100} value={form.name} onChange={handleChange} className={`${field} mt-1`} />
              </label>
              <label className="text-sm font-medium">
                Your email
                <input name="email" type="email" required value={form.email} onChange={handleChange} className={`${field} mt-1`} />
              </label>
              <label className="text-sm font-medium">
                Message
                <textarea
                  name="message"
                  required
                  rows={6}
                  maxLength={5000}
                  placeholder="If this is about a resume, please include its link."
                  value={form.message}
                  onChange={handleChange}
                  className={`${field} mt-1 resize-none`}
                />
              </label>
              {error && <p className="text-red-500 text-sm">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
              >
                {loading ? "Sending..." : "Send message"}
              </button>
              <p className="text-xs text-gray-400">
                We use your email only to handle this request. See our <a href="/legal#privacy" className="underline">Privacy Policy</a>.
              </p>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
