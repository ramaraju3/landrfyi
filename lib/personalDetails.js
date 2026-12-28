// Finds contact details left in a resume. Shared by /submit (to show and fix them) and the server
// (to refuse them). Names and addresses can't be found reliably this way: that's up to the person.
const RULES = [
  {
    label: "Email",
    replacement: "[EMAIL]",
    patterns: [/[\w.%+-]{1,64}(?:@|\s?[[(]at[\])]\s?)[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})+/gi],
  },
  {
    label: "Link",
    replacement: "[LINK]",
    patterns: [
      /\b(?:https?:\/\/|www\.)[^\s<>|•]+/gi,
      // Profile pages and other addresses with a path. "ASP.NET/C#" is a skill, not a link.
      /(?<![\w@.-])(?!asp\.net\/)(?:[a-z0-9-]{1,63}\.){1,4}(?:com|net|org|io|dev|me|co|ai|app|page|site|in|uk)\/[\w@%~+-][^\s<>|•,;)]*/gi,
      // Addresses that are usually someone's own site, even without a path.
      /(?<![\w@.-])[a-z0-9-]{2,63}\.(?:github\.io|vercel\.app|netlify\.app|wordpress\.com|dev|me)(?![\w-])/gi,
    ],
  },
  {
    label: "Phone number",
    replacement: "[PHONE]",
    patterns: [
      /(?<![\w+])\+\d(?:[\s().-]{0,2}\d){7,14}(?!\d)/g, // +44 20 7946 0958
      /(?<![\d.,$-])(?:1[\s.-])?(?:\([2-9]\d{2}\)\s?|[2-9]\d{2}[\s.-])[2-9]\d{2}[\s.-]\d{4}(?![\d-])/g, // (512) 555-0187
      /(?<![\d.,$-])[2-9]\d{9}(?![\d.,%-])/g, // 5125550187
      /(?<=\b(?:phone|mobile|cell|tel|telephone|whatsapp)\b[\s.:#-]{0,4})\(?\d(?:[\s().-]{0,2}\d){6,14}/gi, // Phone: 07911 123456
    ],
  },
];

function scan(text) {
  const found = [];
  for (const { label, replacement, patterns } of RULES) {
    for (const pattern of patterns) {
      text = text.replace(pattern, (match) => {
        const end = label === "Link" ? match.match(/[.,;:!?)\]'"]*$/)[0] : ""; // punctuation after a link
        found.push({ label, text: match.slice(0, match.length - end.length) });
        return replacement + end;
      });
    }
  }
  return { text, found };
}

export const findPersonalDetails = (text) => scan(text).found;
export const redactPersonalDetails = (text) => scan(text).text;
