import { NextResponse } from "next/server";
import { CONTACT_TOPICS } from "../../../lib/contactTopics";
import { checkLimit, visitorId } from "../../../lib/limits";

// Show what people typed as plain text, never as HTML, in the email.
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function POST(request) {
  try {
    const { name: rawName, email, message, topic: rawTopic } = await request.json();
    const name = typeof rawName === "string" ? rawName.trim().slice(0, 100) : "";
    const topic = CONTACT_TOPICS.includes(rawTopic) ? rawTopic : "Feedback"; // the home page form sends no topic

    // Block fake/disposable domains
    const blockedDomains = ["abc.com", "test.com", "example.com", "fake.com", "temp.com", "mailinator.com", "guerrillamail.com", "throwaway.email", "yopmail.com", "sharklasers.com", "spam4.me"];
    const emailDomain = email?.split("@")[1]?.toLowerCase();
    if (!email || !emailDomain || blockedDomains.includes(emailDomain)) {
      return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
    }

    if (typeof message !== "string" || !message.trim() || message.length > 5000) {
      return NextResponse.json({ error: "Please enter a message (up to 5,000 characters)." }, { status: 400 });
    }

    const limited = await checkLimit("contact", visitorId(request));
    if (limited) return NextResponse.json({ error: limited.error }, { status: limited.status });

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": process.env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "landr.fyi", email: "noreply@mg.landr.fyi" },
        to: [{ email: "feedback.document257@passmail.net" }],
        replyTo: { email: email, name: name || "Anonymous" },
        subject: `[landr.fyi] ${topic} from ${name || "Anonymous"}`,
        htmlContent: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <h1 style="color: #4f46e5; font-size: 24px; margin-bottom: 8px;">landr.fyi: ${topic}</h1>
            <hr style="margin-bottom: 24px;" />
            <p><strong>Name:</strong> ${escapeHtml(name || "Not provided")}</p>
            <p><strong>Email:</strong> ${escapeHtml(email)}</p>
            <p><strong>Message:</strong></p>
            <p style="background: #f9fafb; padding: 16px; border-radius: 8px; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(message)}</p>
          </div>
        `,
      }),
    });

    if (!res.ok) {
      const error = await res.json();
      console.error("Brevo error:", error);
      return NextResponse.json({ error: "Failed to send feedback" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Feedback error:", error);
    return NextResponse.json({ error: "Failed to send feedback" }, { status: 500 });
  }
}
