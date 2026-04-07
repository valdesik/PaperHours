export const CURRENCIES = [
  { code: "USD", symbol: "$" },
  { code: "EUR", symbol: "\u20AC" },
  { code: "GBP", symbol: "\u00A3" },
  { code: "NOK", symbol: "kr" },
  { code: "UAH", symbol: "\u20B4" },
  { code: "PLN", symbol: "z\u0142" },
  { code: "SEK", symbol: "kr" },
  { code: "CHF", symbol: "CHF" },
  { code: "JPY", symbol: "\u00A5" },
  { code: "CAD", symbol: "C$" },
] as const;

export type CurrencyCode = typeof CURRENCIES[number]["code"];

export function getCurrencySymbol(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  colorHex: string;
  hourlyRate: number;
  currency: CurrencyCode;
  clientId: string | null;
  budgetHours: number;
  budgetMoney: number;
  createdAt: string;
}

export interface Favorite {
  id: string;
  description: string;
  hours: number;
  projectId: string | null;
  sortOrder: number;
}

export type TimesheetStatus = "draft" | "submitted" | "approved";

export interface Timesheet {
  id: string;
  personName: string;
  position: string;
  fileName: string;
  logoData: string | null; // base64
  periodFrom: string;
  periodTo: string;
  language: string; // "en" | "no"
  status: TimesheetStatus;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  projectId: string | null;
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  detail: string;
  targetType: string; // "timesheet" | "entry" | "project"
  targetId: string;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  date: string;
  descriptionText: string;
  hours: number;
  isTimerEntry: boolean;
  timerStartDate: string | null;
  taskUrl: string | null;
  sortOrder: number;
  billable: boolean;
  timesheetId: string;
}

export type AppLanguage = "en" | "no" | "uk";

export interface TimesheetWithEntries extends Timesheet {
  entries: TimeEntry[];
  project?: Project | null;
}

export interface ImportResult {
  projectsAdded: number;
  timesheetsAdded: number;
  entriesAdded: number;
  duplicatesSkipped: number;
}
