import Link from "next/link";
import AskChat from "../components/AskChat";
import AuthLink from "../components/AuthLink";

export default function AskPage() {
  return (
    <main className="min-h-screen bg-white text-gray-900">
      <nav className="flex justify-between items-center px-8 py-6 max-w-6xl mx-auto border-b">
        <Link href="/" className="text-3xl font-bold text-indigo-600">landr.fyi</Link>
        <div className="flex items-center gap-4 text-sm text-gray-500">
          <Link href="/browse" className="hidden sm:inline hover:text-indigo-600 transition">Browse Resumes</Link>
          <AuthLink className="hover:text-indigo-600 transition" />
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-4xl font-extrabold mb-2">Ask Landr</h1>
        <p className="text-gray-500 mb-4">Ask about the resumes on landr.fyi and get answers with links to the ones it used.</p>
        <AskChat />
      </div>
    </main>
  );
}
