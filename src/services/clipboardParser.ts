export interface ParsedEntry {
  date: Date;
  description: string;
  hours: number;
}

export interface RawTableData {
  headers: string[];
  rows: string[][];
}

const DATE_FORMATS = [
  /^(\d{2})\.(\d{2})\.(\d{4})$/, // dd.MM.yyyy
  /^(\d{2})\/(\d{2})\/(\d{4})$/, // dd/MM/yyyy
  /^(\d{4})-(\d{2})-(\d{2})$/, // yyyy-MM-dd
  /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, // d.M.yyyy
  /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, // d/M/yyyy
];

const DATE_KEYWORDS = [
  "date",
  "dato",
  "day",
  "dag",
];
const DESC_KEYWORDS = [
  "description",
  "beskrivelse",
  "desc",
  "task",
  "oppgave",
  "activity",
  "aktivitet",
];
const HOURS_KEYWORDS = [
  "hours",
  "timer",
  "hrs",
  "time",
  "tid",
];

function detectDelimiter(text: string): string {
  const firstLine = text.split("\n")[0] ?? "";
  if (firstLine.includes("\t")) return "\t";
  if (firstLine.includes(";")) return ";";
  return ",";
}

function parseDate(str: string): Date | null {
  const trimmed = str.trim();

  // dd.MM.yyyy or dd/MM/yyyy
  let m = trimmed.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);

  // yyyy-MM-dd
  m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);

  // MM/dd/yyyy
  m = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return new Date(+m[3], +m[1] - 1, +m[2]);

  return null;
}

function parseHours(str: string): number | null {
  const cleaned = str.trim().replace(",", ".");
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

function isDateLike(str: string): boolean {
  return DATE_FORMATS.some((f) => f.test(str.trim()));
}

function isNumberLike(str: string): boolean {
  return /^\d+([.,]\d+)?$/.test(str.trim());
}

function matchesKeywords(header: string, keywords: string[]): boolean {
  const lower = header.toLowerCase().trim();
  return keywords.some((k) => lower.includes(k));
}

export function parseRaw(text: string): RawTableData | null {
  const delimiter = detectDelimiter(text);
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return null;

  const headers = lines[0].split(delimiter).map((h) => h.trim());
  const rows = lines.slice(1).map((l) => l.split(delimiter).map((c) => c.trim()));

  return { headers, rows };
}

export function autoDetectColumns(
  data: RawTableData
): { dateCol: number; descCol: number; hoursCol: number } | null {
  const { headers, rows } = data;
  if (headers.length < 3) return null;

  let dateCol = -1;
  let descCol = -1;
  let hoursCol = -1;

  // Try keyword detection first
  for (let i = 0; i < headers.length; i++) {
    if (dateCol === -1 && matchesKeywords(headers[i], DATE_KEYWORDS)) dateCol = i;
    if (descCol === -1 && matchesKeywords(headers[i], DESC_KEYWORDS)) descCol = i;
    if (hoursCol === -1 && matchesKeywords(headers[i], HOURS_KEYWORDS))
      hoursCol = i;
  }

  // Try pattern detection from data
  if (dateCol === -1 || descCol === -1 || hoursCol === -1) {
    const sampleRow = rows[0];
    if (sampleRow) {
      for (let i = 0; i < sampleRow.length; i++) {
        if (dateCol === -1 && isDateLike(sampleRow[i])) dateCol = i;
        else if (hoursCol === -1 && isNumberLike(sampleRow[i])) hoursCol = i;
      }
      // Remaining column is description
      for (let i = 0; i < sampleRow.length; i++) {
        if (i !== dateCol && i !== hoursCol && descCol === -1) descCol = i;
      }
    }
  }

  if (dateCol === -1 || descCol === -1 || hoursCol === -1) return null;

  return { dateCol, descCol, hoursCol };
}

export function parseWithMapping(
  text: string,
  dateCol: number,
  descCol: number,
  hoursCol: number
): ParsedEntry[] {
  const data = parseRaw(text);
  if (!data) return [];

  const entries: ParsedEntry[] = [];

  for (const row of data.rows) {
    const dateStr = row[dateCol] ?? "";
    const descStr = row[descCol] ?? "";
    const hoursStr = row[hoursCol] ?? "";

    const date = parseDate(dateStr);
    const hours = parseHours(hoursStr);

    if (date && hours !== null) {
      entries.push({ date, description: descStr, hours });
    }
  }

  return entries;
}

export function autoParse(text: string): ParsedEntry[] | null {
  const data = parseRaw(text);
  if (!data) return null;

  const mapping = autoDetectColumns(data);
  if (!mapping) return null;

  const entries = parseWithMapping(
    text,
    mapping.dateCol,
    mapping.descCol,
    mapping.hoursCol
  );

  return entries.length > 0 ? entries : null;
}
