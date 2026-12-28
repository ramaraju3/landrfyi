"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { redactPersonalDetails } from "../../lib/personalDetails";
import ResumeBadge from "./ResumeBadge";

const MAX_QUESTION = 1000; // keep in sync with app/api/ask/route.js
const MAX_MESSAGES = 9;

// Keeps the chat while they move between pages, in this browser tab only, and only for the same account.
const STORAGE_KEY = "landrfyi_ask";
function loadChat(userId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return saved?.userId === userId && Array.isArray(saved.messages) ? saved.messages : [];
  } catch {
    return [];
  }
}

const EXAMPLES = [
  "What do the tech resumes here have in common?",
  "How do people show impact with numbers?",
  "Which resumes should I read for a product manager job?",
  "How can I make my own bullet points stronger?",
];

// The Ask Landr chat. Used by the /ask page and, with compact, by the popup.
export default function AskChat({ compact = false }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState(null);
  const [messages, setMessages] = useState([]); // { role, text, resumes }
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) setMessages(loadChat(session.user.id));
      setReady(true);
    });
    supabase.from("resumes").select("is_sample").then(({ data }) => {
      if (data) setCounts({ all: data.length, samples: data.filter((r) => r.is_sample).length });
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_OUT") {
        setMessages([]);
        sessionStorage.removeItem(STORAGE_KEY);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    if (compact) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    else endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, loading, compact]);

  useEffect(() => {
    // Only complete exchanges: a question still waiting for its answer isn't kept.
    if (!ready || !session || messages.length % 2 !== 0) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ userId: session.user.id, messages }));
    } catch {} // storage can be full or turned off; the chat still works
  }, [messages, ready, session]);

  useEffect(() => {
    if (compact && ready) inputRef.current?.focus();
  }, [compact, ready]);

  const ask = async (raw) => {
    if (loading || !raw.trim()) return;
    // Contact details never leave the browser. The server checks again.
    const text = redactPersonalDetails(raw.trim()).slice(0, MAX_QUESTION);
    const next = [...messages, { role: "user", text }];
    setMessages(next);
    setQuestion("");
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ messages: next.slice(-MAX_MESSAGES).map(({ role, text }) => ({ role, text })) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || "Something went wrong. Please try again.");
      setMessages([...next, { role: "assistant", text: data.answer, resumes: data.resumes }]);
    } catch (err) {
      setMessages(messages); // put the question back so they can try again
      setQuestion(text);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={compact ? "flex flex-col flex-1 min-h-0" : ""}>
      <div ref={scrollRef} className={`flex flex-col ${compact ? "flex-1 overflow-y-auto overscroll-contain p-4 text-sm" : ""}`}>
        {messages.length > 0 && !loading && (
          <button type="button" onClick={() => { setMessages([]); setError(""); }} className="self-end text-sm text-gray-500 hover:text-indigo-600 mb-3">
            New chat
          </button>
        )}
        {counts?.samples > 0 && (
          <p className="bg-amber-50 text-amber-900 text-sm rounded-xl px-4 py-3 mb-4">
            {counts.samples === counts.all
              ? `All ${counts.all} resumes here are made-up samples for now, so treat the answers as examples.`
              : `${counts.samples} of the ${counts.all} resumes here are made-up samples.`}
          </p>
        )}

        <div aria-live="polite" className="flex flex-col gap-4 mb-6">
          {messages.map((m, i) =>
            m.role === "user" ? (
              <p key={i} className="self-end max-w-[85%] bg-indigo-600 text-white rounded-2xl px-4 py-3 whitespace-pre-line break-words">{m.text}</p>
            ) : (
              <div key={i} className="self-start max-w-[85%] bg-gray-100 rounded-2xl px-4 py-3">
                <p className="whitespace-pre-line break-words">{m.text}</p>
                {m.resumes.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-200 flex flex-col gap-2 text-sm">
                    <span className="text-xs text-gray-500">Resumes used</span>
                    {m.resumes.map((r) => (
                      <span key={r.id} className="flex items-center gap-2">
                        <a href={`/resume/${r.id}`} target="_blank" className="text-indigo-600 hover:underline">{r.role}{r.company_name && ` · ${r.company_name}`}</a>
                        <ResumeBadge resume={r} />
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          )}
          {loading && <p className="self-start bg-gray-100 text-gray-500 rounded-2xl px-4 py-3 animate-pulse">Reading the resumes…</p>}
        </div>

        {ready && session && messages.length === 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {EXAMPLES.map((e) => (
              <button key={e} type="button" onClick={() => ask(e)} disabled={loading} className="border rounded-full px-4 py-2 text-sm text-gray-600 hover:border-indigo-300 hover:text-indigo-600 transition text-left">
                {e}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={compact ? "p-4 border-t" : ""}>
        {!ready ? (
          <p className="text-gray-400">Loading...</p>
        ) : !session ? (
          <div className="bg-indigo-50 rounded-2xl p-6 text-center">
            <h2 className="text-xl font-bold mb-2">Sign in to ask a question</h2>
            <p className="text-gray-600 mb-6">It&apos;s free and takes one email link.</p>
            <Link href="/login?next=/ask" className="inline-block bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition">Sign in</Link>
          </div>
        ) : (
          <>
            <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                aria-label="Your question"
                maxLength={MAX_QUESTION}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about resumes..."
                className="flex-1 min-w-0 border px-4 py-3 rounded-full outline-none focus:ring-2 focus:ring-indigo-300"
              />
              <button type="submit" disabled={loading || !question.trim()} className="bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition disabled:opacity-50">
                Ask
              </button>
            </form>
            {error && <p role="alert" className="text-red-500 mt-3">{error}</p>}
          </>
        )}
        <p className={`text-xs text-gray-400 ${compact ? "mt-3" : "mt-6"}`}>
          <span ref={endRef} />
          AI can make mistakes, and this isn&apos;t career advice. We don&apos;t save your chat. It&apos;s sent to Anthropic&apos;s AI to be answered (<Link href="/legal#privacy" className="underline">details</Link>).
        </p>
      </div>
    </div>
  );
}
