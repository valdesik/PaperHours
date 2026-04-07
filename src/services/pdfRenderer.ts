import { PDFDocument, rgb, StandardFonts, PDFPage, PDFFont } from "pdf-lib";
import type { Timesheet, TimeEntry, AppLanguage } from "../types/models";
import { getStrings } from "./strings";
import { formatHours } from "./formatHours";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const DATE_COL_W = 100;
const HOURS_COL_W = 55;
const DESC_COL_W = CONTENT_WIDTH - DATE_COL_W - HOURS_COL_W;
const TABLE_HEADER_H = 24;
const ROW_H = 22;
const LINE_HEIGHT = 12;

interface ColorScheme {
  bg: [number, number, number];
  text: [number, number, number];
  headerBg: [number, number, number];
  headerText: [number, number, number];
  altRowBg: [number, number, number];
  divider: [number, number, number];
}

const LIGHT: ColorScheme = {
  bg: [1, 1, 1],
  text: [0, 0, 0],
  headerBg: [0.2, 0.2, 0.2],
  headerText: [1, 1, 1],
  altRowBg: [0.96, 0.96, 0.96],
  divider: [0.85, 0.85, 0.85],
};

const DARK: ColorScheme = {
  bg: [0.11, 0.11, 0.12],
  text: [1, 1, 1],
  headerBg: [0.2, 0.2, 0.22],
  headerText: [1, 1, 1],
  altRowBg: [0.15, 0.15, 0.16],
  divider: [0.3, 0.3, 0.32],
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  if (!text) return [""];

  const allLines: string[] = [];

  // Handle explicit newlines first
  const paragraphs = text.split("\n");

  for (const paragraph of paragraphs) {
    const words = paragraph.split(" ");
    let current = "";

    for (const word of words) {
      // If a single word is too wide, break it character by character
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        if (current) {
          allLines.push(current);
          current = "";
        }
        let chunk = "";
        for (const char of word) {
          if (font.widthOfTextAtSize(chunk + char, fontSize) > maxWidth && chunk) {
            allLines.push(chunk);
            chunk = char;
          } else {
            chunk += char;
          }
        }
        current = chunk;
        continue;
      }

      const test = current ? `${current} ${word}` : word;
      const width = font.widthOfTextAtSize(test, fontSize);
      if (width > maxWidth && current) {
        allLines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) allLines.push(current);
    else if (paragraph === "") allLines.push("");
  }

  return allLines.length ? allLines : [""];
}

export interface PDFOptions {
  language: AppLanguage;
  darkMode: boolean;
  showSignature?: boolean;
}

export async function renderPDF(
  timesheet: Timesheet,
  entries: TimeEntry[],
  language: AppLanguage,
  darkMode: boolean,
  options?: Partial<PDFOptions>
): Promise<Uint8Array> {
  const showSignature = options?.showSignature ?? false;
  const strings = getStrings(language);
  const scheme = darkMode ? DARK : LIGHT;
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Courier);
  const fontBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const sortedEntries = [...entries].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // Calculate row heights for multi-line descriptions
  const rowHeights: number[] = sortedEntries.map((e) => {
    const lines = wrapText(e.descriptionText, font, 9, DESC_COL_W - 10);
    return Math.max(ROW_H, lines.length * LINE_HEIGHT + 10);
  });

  let page = addPage(pdfDoc, scheme);
  let y = PAGE_HEIGHT - MARGIN;

  // Logo
  if (timesheet.logoData) {
    try {
      // Extract base64 data (handle both raw base64 and data URL)
      let rawBase64 = timesheet.logoData;
      let isPng = true;
      if (rawBase64.startsWith("data:")) {
        isPng = rawBase64.includes("image/png");
        rawBase64 = rawBase64.split(",")[1] ?? rawBase64;
      }
      const logoBytes = Uint8Array.from(atob(rawBase64), (c) =>
        c.charCodeAt(0)
      );
      let logoImage;
      try {
        logoImage = isPng
          ? await pdfDoc.embedPng(logoBytes)
          : await pdfDoc.embedJpg(logoBytes);
      } catch {
        logoImage = isPng
          ? await pdfDoc.embedJpg(logoBytes)
          : await pdfDoc.embedPng(logoBytes);
      }
      const scale = Math.min(60 / logoImage.width, 60 / logoImage.height);
      const w = logoImage.width * scale;
      const h = logoImage.height * scale;
      page.drawImage(logoImage, {
        x: MARGIN,
        y: y - h,
        width: w,
        height: h,
      });
      y -= h + 10;
    } catch {
      // Skip logo on error
    }
  }

  // Title (person name)
  page.drawText(timesheet.personName || strings.untitled, {
    x: MARGIN,
    y,
    size: 18,
    font: fontBold,
    color: rgb(...scheme.text),
  });
  y -= 22;

  // Position
  if (timesheet.position) {
    page.drawText(timesheet.position, {
      x: MARGIN,
      y,
      size: 13,
      font: font,
      color: rgb(0.4, 0.4, 0.4),
    });
    y -= 18;
  }

  // Period
  const fromStr = formatDate(timesheet.periodFrom);
  const toStr = formatDate(timesheet.periodTo);
  page.drawText(`${strings.period}: ${fromStr} - ${toStr}`, {
    x: MARGIN,
    y,
    size: 10,
    font: font,
    color: rgb(...scheme.text),
  });
  y -= 20;

  // Separator line
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 1,
    color: rgb(...scheme.divider),
  });
  y -= 15;

  // Table Header
  drawTableHeader(page, y, scheme, fontBold, strings);
  y -= TABLE_HEADER_H;

  // Table Rows
  for (let i = 0; i < sortedEntries.length; i++) {
    const entry = sortedEntries[i];
    const rowH = rowHeights[i];

    // Check page overflow
    if (y - rowH < MARGIN + 40) {
      page = addPage(pdfDoc, scheme);
      y = PAGE_HEIGHT - MARGIN;
      drawTableHeader(page, y, scheme, fontBold, strings);
      y -= TABLE_HEADER_H;
    }

    // Alternating row background
    if (i % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: y - rowH,
        width: CONTENT_WIDTH,
        height: rowH,
        color: rgb(...scheme.altRowBg),
      });
    }

    // Row divider
    page.drawLine({
      start: { x: MARGIN, y: y - rowH },
      end: { x: PAGE_WIDTH - MARGIN, y: y - rowH },
      thickness: 0.5,
      color: rgb(...scheme.divider),
    });

    // Date
    page.drawText(formatDate(entry.date), {
      x: MARGIN + 5,
      y: y - 15,
      size: 9,
      font: font,
      color: rgb(...scheme.text),
    });

    // Hours (right-aligned)
    const hoursStr = formatHours(entry.hours);
    const hoursW = font.widthOfTextAtSize(hoursStr, 9);
    page.drawText(hoursStr, {
      x: MARGIN + DATE_COL_W + HOURS_COL_W - hoursW - 5,
      y: y - 15,
      size: 9,
      font: font,
      color: rgb(...scheme.text),
    });

    // Description (multi-line)
    const descLines = wrapText(entry.descriptionText, font, 9, DESC_COL_W - 10);
    for (let li = 0; li < descLines.length; li++) {
      page.drawText(descLines[li], {
        x: MARGIN + DATE_COL_W + HOURS_COL_W + 5,
        y: y - 15 - li * LINE_HEIGHT,
        size: 9,
        font: font,
        color: rgb(...scheme.text),
      });
    }

    y -= rowH;
  }

  // Total
  y -= 25;
  if (y < MARGIN + 30) {
    page = addPage(pdfDoc, scheme);
    y = PAGE_HEIGHT - MARGIN;
  }

  const totalHours = sortedEntries.reduce((sum, e) => sum + e.hours, 0);
  const totalStr = `${strings.totalHours}: ${formatHours(totalHours)}`;
  const totalW = fontBold.widthOfTextAtSize(totalStr, 12);
  page.drawText(totalStr, {
    x: PAGE_WIDTH - MARGIN - totalW,
    y,
    size: 12,
    font: fontBold,
    color: rgb(...scheme.text),
  });

  // Signature (optional)
  if (showSignature) {
    y -= 50;
    if (y < MARGIN + 40) {
      page = addPage(pdfDoc, scheme);
      y = PAGE_HEIGHT - MARGIN - 50;
    }

    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: MARGIN + 200, y },
      thickness: 0.75,
      color: rgb(...scheme.text),
    });
    page.drawText(strings.signature, {
      x: MARGIN,
      y: y - 14,
      size: 9,
      font: font,
      color: rgb(...scheme.text),
    });

    page.drawLine({
      start: { x: PAGE_WIDTH - MARGIN - 150, y },
      end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 0.75,
      color: rgb(...scheme.text),
    });
    page.drawText(strings.date, {
      x: PAGE_WIDTH - MARGIN - 150,
      y: y - 14,
      size: 9,
      font: font,
      color: rgb(...scheme.text),
    });
  }

  // Page numbers
  const totalPages = pdfDoc.getPageCount();
  if (totalPages > 1) {
    for (let i = 0; i < totalPages; i++) {
      const p = pdfDoc.getPage(i);
      const pageNumStr = `${i + 1} / ${totalPages}`;
      const numW = font.widthOfTextAtSize(pageNumStr, 8);
      p.drawText(pageNumStr, {
        x: (PAGE_WIDTH - numW) / 2,
        y: MARGIN / 2 - 4,
        size: 8,
        font: font,
        color: rgb(...scheme.text),
      });
    }
  }

  return pdfDoc.save();
}

function addPage(doc: PDFDocument, scheme: ColorScheme): PDFPage {
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  // Background
  page.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    color: rgb(...scheme.bg),
  });
  return page;
}

function drawTableHeader(
  page: PDFPage,
  y: number,
  scheme: ColorScheme,
  font: PDFFont,
  strings: ReturnType<typeof getStrings>
) {
  // Header background
  page.drawRectangle({
    x: MARGIN,
    y: y - TABLE_HEADER_H,
    width: CONTENT_WIDTH,
    height: TABLE_HEADER_H,
    color: rgb(...scheme.headerBg),
  });

  const textY = y - 16;

  page.drawText(strings.date, {
    x: MARGIN + 5,
    y: textY,
    size: 10,
    font,
    color: rgb(...scheme.headerText),
  });

  page.drawText(strings.hours, {
    x: MARGIN + DATE_COL_W + 5,
    y: textY,
    size: 10,
    font,
    color: rgb(...scheme.headerText),
  });

  page.drawText(strings.description, {
    x: MARGIN + DATE_COL_W + HOURS_COL_W + 5,
    y: textY,
    size: 10,
    font,
    color: rgb(...scheme.headerText),
  });
}
