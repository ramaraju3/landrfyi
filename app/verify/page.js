"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function VerifyContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const id = searchParams.get("id");
  const [status, setStatus] = useState("verifying");

  useEffect(() => {
    const verify = async () => {
      if (!token || !id) {
        setStatus("error");
        return;
      }

      const res = await fetch("/api/verify/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId: id, token }),
      });

      if (!res.ok) {
        setStatus("error");
        return;
      }

      setStatus("success");
    };

    verify();
  }, [token, id]);

  return (
    <div className="text-center px-6">
      {status === "verifying" && (
        <>
          <div className="text-5xl mb-4">⏳</div>
          <h1 className="text-2xl font-bold mb-2">Verifying your submission...</h1>
          <p className="text-gray-500">Just a moment</p>
        </>
      )}
      {status === "success" && (
        <>
          <div className="text-5xl mb-4">✅</div>
          <h1 className="text-2xl font-bold mb-2">You&apos;re verified!</h1>
          <p className="text-gray-500 mb-8">Your resume now has a verified badge on landr.fyi</p>
          <a href="/browse" className="bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition">
            Browse Resumes
          </a>
        </>
      )}
      {status === "error" && (
        <>
          <div className="text-5xl mb-4">❌</div>
          <h1 className="text-2xl font-bold mb-2">Verification failed</h1>
          <p className="text-gray-500 mb-8">This link may have expired or is invalid.</p>
          <Link href="/" className="bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-indigo-700 transition">
            Go Home
          </Link>
        </>
      )}
    </div>
  );
}

export default function VerifyPage() {
  return (
    <main className="min-h-screen bg-white flex items-center justify-center">
      <Suspense fallback={
        <div className="text-center">
          <div className="text-5xl mb-4">⏳</div>
          <p className="text-gray-500">Loading...</p>
        </div>
      }>
        <VerifyContent />
      </Suspense>
    </main>
  );
}
