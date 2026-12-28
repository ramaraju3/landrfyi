// Shared by /submit (instant feedback) and /api/verify (the check that counts).
const PERSONAL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "ymail.com", "hotmail.com", "outlook.com", "live.com", "msn.com",
  "icloud.com", "me.com", "mac.com", "aol.com", "protonmail.com", "proton.me", "mail.com", "gmx.com", "zoho.com",
]);

export const emailDomain = (email) => email.split("@")[1]?.trim().toLowerCase() ?? "";

export const isPersonalEmail = (email) => PERSONAL_DOMAINS.has(emailDomain(email));
