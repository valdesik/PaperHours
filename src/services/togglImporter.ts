/**
 * Parses Toggl Track and Clockify CSV exports into time entries.
 *
 * Toggl CSV columns: User, Email, Client, Project, Task, Description, Billable,
 *   Start date, Start time, End date, End time, Duration, Tags, Amount
 *
 * Clockify CSV columns: Project, Client, Description, Task, User, Group, Email,
 *   Tags, Billable, Start Date, Start Time, End Date, End Time, Duration (h),
 *   Duration (decimal), Billable Rate, Billable Amount
 */

export interface ImportedEntry {
  date: Date;
  description: string;
  hours: number;
  project?: string;
  tags?: string[];
}

function parseDuration(dur: string): number {
  // HH:MM:SS format
  const hms = dur.match(/^(\d+):(\d+):(\d+)$/);
  if (hms) return +hms[1] + +hms[2] / 60 + +hms[3] / 3600;

  // Decimal hours
  const decimal = parseFloat(dur.replace(",", "."));
  if (!isNaN(decimal)) return decimal;

  return 0;
}

function parseDate(str: string): Date | null {
  // yyyy-MM-dd
  let m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);

  // MM/dd/yyyy
  m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return new Date(+m[3], +m[1] - 1, +m[2]);

  // dd.MM.yyyy
  m = str.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);

  // dd/MM/yyyy
  m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);

  return null;
}

function detectDelimiter(text: string): string {
  const first = text.split("\n")[0] ?? "";
  if (first.includes("\t")) return "\t";
  // Count commas vs semicolons
  const commas = (first.match(/,/g) ?? []).length;
  const semis = (first.match(/;/g) ?? []).length;
  return semis > commas ? ";" : ",";
}

function parseCSV(text: string): string[][] {
  const delimiter = detectDelimiter(text);
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.map((line) => {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

function findCol(headers: string[], ...candidates: string[]): number {
  const lower = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  for (const c of candidates) {
    const idx = lower.indexOf(c.toLowerCase().replace(/[^a-z0-9]/g, ""));
    if (idx !== -1) return idx;
  }
  return -1;
}

export function parseTogglCSV(text: string): ImportedEntry[] {
  const rows = parseCSV(text);
  if (rows.length < 2) return [];

  const headers = rows[0];

  // Find relevant columns
  const descCol = findCol(headers, "Description", "Desc", "Task");
  const dateCol = findCol(headers, "Start date", "Start Date", "Date");
  const durCol = findCol(headers, "Duration", "Duration (h)", "Duration (decimal)", "Hours");
  const projCol = findCol(headers, "Project");
  const tagsCol = findCol(headers, "Tags");

  if (dateCol === -1 || durCol === -1) return [];

  const entries: ImportedEntry[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length <= Math.max(dateCol, durCol)) continue;

    const dateStr = row[dateCol];
    const date = parseDate(dateStr);
    if (!date) continue;

    const hours = parseDuration(row[durCol]);
    if (hours <= 0) continue;

    const description = descCol !== -1 ? row[descCol] ?? "" : "";
    const project = projCol !== -1 ? row[projCol] ?? undefined : undefined;
    const tags = tagsCol !== -1 && row[tagsCol]
      ? row[tagsCol].split(",").map((t) => t.trim()).filter(Boolean)
      : undefined;

    entries.push({ date, description, hours, project, tags });
  }

  return entries;
}
