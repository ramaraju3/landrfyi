"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, X } from "lucide-react";

// Loaded on the first click, so it doesn't slow down pages for people who never open it.
const AskChat = dynamic(() => import("./AskChat"), { loading: () => <p className="p-4 text-sm text-gray-400">Loading...</p> });

// The full chat page, and pages where a chat button would only get in the way of signing in.
const HIDDEN_ON = ["/ask", "/login", "/auth", "/verify"];

// The Ask Landr button in the bottom right corner of every page.
export default function AskPopup() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false); // stays loaded after closing, so an answer on its way isn't lost
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (HIDDEN_ON.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return null;

  return (
    <>
      {/* On phones, room to scroll the end of the page clear of the button */}
      <div className="h-24 sm:hidden" />
      {opened && (
        <div
          id="ask-popup"
          role="dialog"
          aria-label="Ask Landr"
          className={`${open ? "flex" : "hidden"} flex-col fixed z-40 bg-white text-gray-900 border shadow-2xl overflow-hidden inset-x-3 bottom-24 h-[70dvh] rounded-2xl sm:left-auto sm:right-6 sm:w-96 sm:h-[600px] sm:max-h-[calc(100dvh-11rem)]`}
        >
          <div className="flex justify-between items-center bg-indigo-600 text-white px-4 py-3">
            <span className="font-semibold">Ask Landr</span>
            <Link href="/ask" onClick={() => setOpen(false)} className="text-sm underline">Open full page</Link>
          </div>
          <AskChat compact />
        </div>
      )}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => { setOpen(!open); setOpened(true); }}
        aria-expanded={open}
        aria-controls="ask-popup"
        aria-label={open ? "Close Ask Landr" : "Open Ask Landr"}
        className="fixed z-40 bottom-6 right-6 h-14 min-w-14 px-4 sm:px-5 flex items-center justify-center gap-2 bg-indigo-600 text-white rounded-full shadow-lg font-semibold hover:bg-indigo-700 transition"
      >
        {open ? <X className="w-5 h-5" /> : <><MessageCircle className="w-6 h-6 sm:w-5 sm:h-5" /> <span className="hidden sm:inline">Ask Landr</span></>}
      </button>
    </>
  );
}
