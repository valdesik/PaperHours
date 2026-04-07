import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { Project, TimeEntry } from "../types/models";
import { getCurrencySymbol } from "../types/models";
import { formatHours } from "./formatHours";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 50;

export async function renderInvoice(
  project: Project,
  entries: TimeEntry[],
  authorName: string,
  invoiceNumber: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([PAGE_W, PAGE_H]);

  const curr = getCurrencySymbol(project.currency || "USD");
  const rate = project.hourlyRate;
  const totalHours = entries.reduce((s, e) => s + e.hours, 0);
  const totalAmount = totalHours * rate;

  let y = PAGE_H - M;

  // Title
  page.drawText("INVOICE", { x: M, y, size: 28, font: fontBold, color: rgb(0, 0, 0) });
  y -= 16;
  page.drawText(`#${invoiceNumber}`, { x: M, y, size: 12, font, color: rgb(0.5, 0.5, 0.5) });
  y -= 30;

  // From / To
  page.drawText("From:", { x: M, y, size: 10, font: fontBold, color: rgb(0.4, 0.4, 0.4) });
  page.drawText(authorName || "—", { x: M, y: y - 14, size: 12, font, color: rgb(0, 0, 0) });

  page.drawText("Project:", { x: 300, y, size: 10, font: fontBold, color: rgb(0.4, 0.4, 0.4) });
  page.drawText(project.name, { x: 300, y: y - 14, size: 12, font, color: rgb(0, 0, 0) });
  y -= 40;

  // Date
  const now = new Date();
  const dateStr = `${String(now.getDate()).padStart(2, "0")}.${String(now.getMonth() + 1).padStart(2, "0")}.${now.getFullYear()}`;
  page.drawText(`Date: ${dateStr}`, { x: M, y, size: 10, font, color: rgb(0.4, 0.4, 0.4) });
  page.drawText(`Rate: ${curr}${rate}/h`, { x: 300, y, size: 10, font, color: rgb(0.4, 0.4, 0.4) });
  y -= 30;

  // Separator
  page.drawLine({ start: { x: M, y }, end: { x: PAGE_W - M, y }, thickness: 1, color: rgb(0.85, 0.85, 0.85) });
  y -= 20;

  // Table header
  const col1 = M;
  const col2 = M + 90;
  const col3 = PAGE_W - M - 80;
  const col4 = PAGE_W - M;

  page.drawText("Date", { x: col1, y, size: 9, font: fontBold, color: rgb(0.5, 0.5, 0.5) });
  page.drawText("Description", { x: col2, y, size: 9, font: fontBold, color: rgb(0.5, 0.5, 0.5) });
  page.drawText("Hours", { x: col3, y, size: 9, font: fontBold, color: rgb(0.5, 0.5, 0.5) });

  const amtLabel = "Amount";
  const amtW = fontBold.widthOfTextAtSize(amtLabel, 9);
  page.drawText(amtLabel, { x: col4 - amtW, y, size: 9, font: fontBold, color: rgb(0.5, 0.5, 0.5) });
  y -= 18;

  // Rows
  const sorted = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  for (const e of sorted) {
    if (y < M + 60) break; // simple overflow guard

    const d = new Date(e.date);
    const dd = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
    const amt = `${curr}${(e.hours * rate).toFixed(2)}`;

    page.drawText(dd, { x: col1, y, size: 9, font, color: rgb(0, 0, 0) });
    page.drawText(e.descriptionText.substring(0, 60), { x: col2, y, size: 9, font, color: rgb(0, 0, 0) });
    page.drawText(formatHours(e.hours), { x: col3, y, size: 9, font, color: rgb(0, 0, 0) });

    const amtTextW = font.widthOfTextAtSize(amt, 9);
    page.drawText(amt, { x: col4 - amtTextW, y, size: 9, font, color: rgb(0, 0, 0) });
    y -= 16;
  }

  // Total
  y -= 10;
  page.drawLine({ start: { x: col3 - 20, y: y + 6 }, end: { x: col4, y: y + 6 }, thickness: 1, color: rgb(0.85, 0.85, 0.85) });

  const totalLabel = "Total:";
  page.drawText(totalLabel, { x: col3 - 20, y: y - 8, size: 11, font: fontBold, color: rgb(0, 0, 0) });

  const totalStr = `${curr}${totalAmount.toFixed(2)}`;
  const totalW = fontBold.widthOfTextAtSize(totalStr, 14);
  page.drawText(totalStr, { x: col4 - totalW, y: y - 10, size: 14, font: fontBold, color: rgb(0, 0, 0) });

  y -= 30;
  page.drawText(`${formatHours(totalHours)} hours × ${curr}${rate}/h`, {
    x: col3 - 20, y, size: 9, font, color: rgb(0.5, 0.5, 0.5),
  });

  return doc.save();
}
