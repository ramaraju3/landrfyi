// Builds a simple PDF from resume text. Used by the server when a resume is saved.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const REPLACEMENTS = { "\t": "    ", "\r": "", "→": "->", "✓": "-", "✔": "-", "➢": "-", "−": "-", "‑": "-", "\u200b": "" };

// The built-in PDF font only covers Western European characters and throws on
// anything else, so swap unsupported ones for the closest thing it can draw.
function toEncodable(text, font) {
  const ok = (s) => {
    try { font.encodeText(s); return true; } catch { return false; }
  };
  return text
    .split("\n")
    .map((line) =>
      Array.from(line.normalize("NFC"), (ch) => {
        if (ch in REPLACEMENTS) return REPLACEMENTS[ch];
        if (ok(ch)) return ch;
        if (/[●▪■◦○‣⁃∙\uf0b7\uf0a7]/.test(ch)) return "•";
        const plain = ch.normalize("NFKD").replace(/\p{M}/gu, ""); // ż → z, ligatures → letters
        return plain && ok(plain) ? plain : "?";
      }).join("")
    )
    .join("\n");
}

export async function textToPdf(text) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 612;
  const pageHeight = 792;
  const margin = 60;
  const fontSize = 10;
  const lineHeight = 16;
  const maxWidth = pageWidth - margin * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  // Add header
  page.drawText("landr.fyi — Anonymized Resume", {
    x: margin,
    y: y,
    size: 8,
    font,
    color: rgb(0.6, 0.6, 0.6),
  });
  y -= 24;

  // Split text into lines and wrap
  const lines = toEncodable(text, font).split("\n");

  for (const line of lines) {
    if (!line.trim()) {
      y -= lineHeight * 0.5;
      continue;
    }

    // Word wrap long lines
    const words = line.split(" ");
    let currentLine = "";

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const textWidth = font.widthOfTextAtSize(testLine, fontSize);

      if (textWidth > maxWidth && currentLine) {
        // Check if new page needed
        if (y < margin + lineHeight) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          y = pageHeight - margin;
        }

        const isHeader = currentLine === currentLine.toUpperCase() && currentLine.length > 3;
        page.drawText(currentLine, {
          x: margin,
          y,
          size: isHeader ? fontSize + 1 : fontSize,
          font: isHeader ? boldFont : font,
          color: rgb(0.1, 0.1, 0.1),
        });
        y -= lineHeight;
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      if (y < margin + lineHeight) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }

      const isHeader = currentLine === currentLine.toUpperCase() && currentLine.length > 3;
      page.drawText(currentLine, {
        x: margin,
        y,
        size: isHeader ? fontSize + 1 : fontSize,
        font: isHeader ? boldFont : font,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= lineHeight;
    }
  }

  return pdfDoc.save();
}
