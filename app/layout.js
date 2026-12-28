import { DM_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Analytics } from '@vercel/analytics/react';
import AskPopup from "./components/AskPopup";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata = {
  title: "landr.fyi — See the resumes that actually got them hired",
  description:
    "A growing library of anonymized resumes, starting with made-up samples. Browse them, ask questions, and share yours.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${playfair.variable}`}>
      <body className="font-sans">{children}<AskPopup /><Analytics /></body>
    </html>
  );
}
