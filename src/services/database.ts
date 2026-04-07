import Database from "@tauri-apps/plugin-sql";
import { v4 as uuidv4 } from "uuid";
import type {
  Project,
  Timesheet,
  TimeEntry,
  ImportResult,
  ActivityLogEntry,
  TimesheetStatus,
} from "../types/models";

export type DbBackend = "sqlite" | "mysql" | "postgres";

export interface DbConfig {
  backend: DbBackend;
  // MySQL/MariaDB
  mysqlHost: string;
  mysqlPort: number;
  mysqlUser: string;
  mysqlPassword: string;
  mysqlDatabase: string;
  // PostgreSQL (Neon, Supabase, local)
  pgHost: string;
  pgPort: number;
  pgUser: string;
  pgPassword: string;
  pgDatabase: string;
  pgSsl: boolean;
}

export function loadDbConfig(): DbConfig {
  try {
    const stored = localStorage.getItem("dbConfig");
    if (stored) return JSON.parse(stored);
  } catch {}
  return {
    backend: "sqlite",
    mysqlHost: "localhost", mysqlPort: 3306, mysqlUser: "root", mysqlPassword: "", mysqlDatabase: "paperhours",
    pgHost: "", pgPort: 5432, pgUser: "paperhours", pgPassword: "", pgDatabase: "paperhours", pgSsl: true,
  };
}

export function saveDbConfig(config: DbConfig) {
  localStorage.setItem("dbConfig", JSON.stringify(config));
}

let db: Database | null = null;
let currentBackend: DbBackend = "sqlite";

function getConnectionString(config: DbConfig): string {
  if (config.backend === "mysql") {
    return `mysql://${config.mysqlUser}:${config.mysqlPassword}@${config.mysqlHost}:${config.mysqlPort}/${config.mysqlDatabase}`;
  }
  if (config.backend === "postgres") {
    const sslParam = config.pgSsl ? "?sslmode=require" : "";
    return `postgres://${config.pgUser}:${config.pgPassword}@${config.pgHost}:${config.pgPort}/${config.pgDatabase}${sslParam}`;
  }
  return "sqlite:pdf_generator.db";
}

export async function getDb(): Promise<Database> {
  if (!db) {
    const config = loadDbConfig();
    currentBackend = config.backend;
    try {
      db = await Database.load(getConnectionString(config));
    } catch (e) {
      // If non-sqlite backend fails, fall back to sqlite automatically
      if (currentBackend !== "sqlite") {
        console.warn(`Failed to connect to ${currentBackend}, falling back to SQLite:`, e);
        currentBackend = "sqlite";
        saveDbConfig({ ...config, backend: "sqlite" });
        db = await Database.load("sqlite:pdf_generator.db");
      } else {
        throw e;
      }
    }
    if (currentBackend === "sqlite") {
      await db.execute("PRAGMA foreign_keys = ON");
    }
    await initSchema();
  }
  return db;
}

export async function reconnectDb(): Promise<void> {
  if (db) {
    try { await db.close(); } catch {}
  }
  db = null;
  await getDb();
}

/**
 * Migrate all data from current backend to the new one (after config change).
 * 1. Export from CURRENT (old) connection
 * 2. Close old, open new
 * 3. Import into new
 */
export async function migrateToNewBackend(): Promise<ImportResult> {
  // Step 1: export from current DB before closing
  const json = await exportDatabase();

  // Step 2: close old, open new (reads fresh config from localStorage)
  if (db) { try { await db.close(); } catch {} }
  db = null;
  await getDb();

  // Step 3: import into new DB
  return await importDatabase(json);
}

export function getCurrentBackend(): DbBackend {
  return currentBackend;
}

/**
 * Adapt SQL for MySQL compatibility.
 * TEXT PRIMARY KEY -> VARCHAR(36), REAL -> DOUBLE, INTEGER -> INT
 */
function adaptSQL(sql: string): string {
  if (currentBackend === "sqlite") return sql;
  // MySQL and PostgreSQL both need VARCHAR for indexed/PK TEXT columns
  sql = sql
    .replace(/\bid TEXT PRIMARY KEY\b/gi, "id VARCHAR(36) PRIMARY KEY")
    .replace(/\b(key) TEXT PRIMARY KEY\b/gi, "$1 VARCHAR(255) PRIMARY KEY")
    .replace(/\b(\w+Id) TEXT\b/gi, "$1 VARCHAR(36)")
    .replace(/\b(entryId|tagId) TEXT NOT NULL\b/gi, "$1 VARCHAR(36) NOT NULL")
    .replace(/\b(weekKey|dateKey) TEXT NOT NULL\b/gi, "$1 VARCHAR(255) NOT NULL");
  if (currentBackend === "mysql") {
    sql = sql.replace(/\bREAL\b/gi, "DOUBLE").replace(/\bINTEGER\b/gi, "INT");
  }
  if (currentBackend === "postgres") {
    sql = sql.replace(/\bINTEGER\b/gi, "INTEGER"); // already compatible
  }
  return sql;
}

/** Run DDL with MySQL adaptation */
async function runDDL(d: Database, sql: string) {
  await d.execute(adaptSQL(sql));
}

/** Run migration (ALTER TABLE) — silently ignore if column exists */
async function migrate(d: Database, sql: string) {
  try { await d.execute(adaptSQL(sql)); } catch { /* already exists */ }
}

async function initSchema() {
  const d = db!;
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      colorHex TEXT NOT NULL DEFAULT '#007AFF',
      hourlyRate REAL NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS timesheets (
      id TEXT PRIMARY KEY,
      personName TEXT NOT NULL DEFAULT '',
      position TEXT NOT NULL DEFAULT '',
      fileName TEXT NOT NULL DEFAULT '',
      logoData TEXT,
      periodFrom TEXT NOT NULL,
      periodTo TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      projectId TEXT REFERENCES projects(id) ON DELETE SET NULL
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS time_entries (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      descriptionText TEXT NOT NULL DEFAULT '',
      hours REAL NOT NULL DEFAULT 0,
      isTimerEntry INTEGER NOT NULL DEFAULT 0,
      timerStartDate TEXT,
      taskUrl TEXT,
      timesheetId TEXT NOT NULL REFERENCES timesheets(id) ON DELETE CASCADE
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      entryDescriptions TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      colorHex TEXT NOT NULL DEFAULT '#636366'
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS entry_tags (
      entryId TEXT NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
      tagId TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (entryId, tagId)
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS agenda_items (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL DEFAULT '',
      done INTEGER NOT NULL DEFAULT 0,
      weekKey TEXT NOT NULL,
      projectId TEXT REFERENCES projects(id) ON DELETE SET NULL,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS recurring_entries (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL DEFAULT '',
      hours REAL NOT NULL DEFAULT 0,
      timesheetId TEXT NOT NULL REFERENCES timesheets(id) ON DELETE CASCADE,
      frequency TEXT NOT NULL DEFAULT 'weekly',
      dayOfWeek INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      lastApplied TEXT,
      createdAt TEXT NOT NULL
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS entry_comments (
      id TEXT PRIMARY KEY,
      entryId TEXT NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
      text TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    )
  `);
  // Bug reports
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS bug_reports (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      severity TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'open',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);
  // Clients
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    )
  `);
  // Favorites
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL DEFAULT '',
      hours REAL NOT NULL DEFAULT 0,
      projectId TEXT REFERENCES projects(id) ON DELETE SET NULL,
      sortOrder INTEGER NOT NULL DEFAULT 0
    )
  `);
  // Kanban tasks
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS kanban_tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      projectId TEXT REFERENCES projects(id) ON DELETE SET NULL,
      dueDate TEXT,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      timesheetId TEXT REFERENCES timesheets(id) ON DELETE SET NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    )
  `);
  // Leave / Time off
  await d.execute(`
    CREATE TABLE IF NOT EXISTS leave_entries (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL DEFAULT 'vacation',
      dateFrom TEXT NOT NULL,
      dateTo TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    )
  `);
  // App settings
  await d.execute(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    )
  `);
  // Migrations
  await migrate(d, "ALTER TABLE time_entries ADD COLUMN taskUrl TEXT");
  await migrate(d, "ALTER TABLE projects ADD COLUMN hourlyRate REAL NOT NULL DEFAULT 0");
  await migrate(d, "ALTER TABLE time_entries ADD COLUMN sortOrder INTEGER NOT NULL DEFAULT 0");
  await migrate(d, "ALTER TABLE projects ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD'");
  await migrate(d, "ALTER TABLE agenda_items ADD COLUMN projectId TEXT REFERENCES projects(id) ON DELETE SET NULL");
  await migrate(d, "ALTER TABLE timesheets ADD COLUMN status TEXT NOT NULL DEFAULT 'draft'");
  // New migrations
  await migrate(d, "ALTER TABLE projects ADD COLUMN clientId TEXT REFERENCES clients(id) ON DELETE SET NULL");
  await migrate(d, "ALTER TABLE projects ADD COLUMN budgetHours REAL NOT NULL DEFAULT 0");
  await migrate(d, "ALTER TABLE projects ADD COLUMN budgetMoney REAL NOT NULL DEFAULT 0");
  await migrate(d, "ALTER TABLE time_entries ADD COLUMN billable INTEGER NOT NULL DEFAULT 1");
  await migrate(d, "ALTER TABLE timesheets ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0");
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS daily_notes (
      id TEXT PRIMARY KEY,
      dateKey TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      updatedAt TEXT NOT NULL
    )
  `);
  await runDDL(d, `
    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      targetType TEXT NOT NULL DEFAULT '',
      targetId TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    )
  `);
}

// ---- Projects ----

export async function getAllProjects(): Promise<Project[]> {
  const d = await getDb();
  return d.select("SELECT * FROM projects ORDER BY name ASC");
}

export async function createProject(
  name: string,
  colorHex: string,
  hourlyRate: number = 0,
  currency: string = "USD"
): Promise<Project> {
  const d = await getDb();
  const project: Project = {
    id: uuidv4(),
    name,
    colorHex,
    hourlyRate,
    currency: currency as any,
    clientId: null,
    budgetHours: 0,
    budgetMoney: 0,
    createdAt: new Date().toISOString(),
  };
  await d.execute(
    "INSERT INTO projects (id, name, colorHex, hourlyRate, currency, createdAt) VALUES ($1, $2, $3, $4, $5, $6)",
    [project.id, project.name, project.colorHex, project.hourlyRate, project.currency, project.createdAt]
  );
  return project;
}

export async function updateProject(
  id: string,
  name: string,
  colorHex: string,
  hourlyRate: number = 0,
  currency: string = "USD"
): Promise<void> {
  const d = await getDb();
  await d.execute("UPDATE projects SET name = $1, colorHex = $2, hourlyRate = $3, currency = $4 WHERE id = $5", [
    name,
    colorHex,
    hourlyRate,
    currency,
    id,
  ]);
}

export async function deleteProject(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("UPDATE timesheets SET projectId = NULL WHERE projectId = $1", [
    id,
  ]);
  await d.execute("DELETE FROM projects WHERE id = $1", [id]);
}

export async function getProjectTimesheetCount(id: string): Promise<number> {
  const d = await getDb();
  const rows: { count: number }[] = await d.select(
    "SELECT COUNT(*) as count FROM timesheets WHERE projectId = $1",
    [id]
  );
  return rows[0]?.count ?? 0;
}

export async function getProjectTotalHours(id: string): Promise<number> {
  const d = await getDb();
  const rows: { total: number }[] = await d.select(
    `SELECT COALESCE(SUM(te.hours), 0) as total
     FROM time_entries te
     JOIN timesheets t ON te.timesheetId = t.id
     WHERE t.projectId = $1`,
    [id]
  );
  return rows[0]?.total ?? 0;
}

// ---- Timesheets ----

export async function getAllTimesheets(): Promise<Timesheet[]> {
  const d = await getDb();
  return d.select("SELECT * FROM timesheets ORDER BY updatedAt DESC");
}

export async function getTimesheet(id: string): Promise<Timesheet | null> {
  const d = await getDb();
  const rows: Timesheet[] = await d.select(
    "SELECT * FROM timesheets WHERE id = $1",
    [id]
  );
  return rows[0] ?? null;
}

export async function createTimesheet(
  data: Partial<Timesheet>
): Promise<Timesheet> {
  const d = await getDb();
  const now = new Date().toISOString();
  const ts: Timesheet = {
    id: uuidv4(),
    personName: data.personName ?? "",
    position: data.position ?? "",
    fileName: data.fileName ?? "",
    logoData: data.logoData ?? null,
    periodFrom: data.periodFrom ?? now,
    periodTo: data.periodTo ?? now,
    language: data.language ?? "en",
    status: data.status ?? "draft",
    pinned: data.pinned ?? false,
    createdAt: now,
    updatedAt: now,
    projectId: data.projectId ?? null,
  };
  await d.execute(
    `INSERT INTO timesheets (id, personName, position, fileName, logoData, periodFrom, periodTo, language, createdAt, updatedAt, projectId)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      ts.id,
      ts.personName,
      ts.position,
      ts.fileName,
      ts.logoData,
      ts.periodFrom,
      ts.periodTo,
      ts.language,
      ts.createdAt,
      ts.updatedAt,
      ts.projectId,
    ]
  );
  return ts;
}

export async function updateTimesheet(
  id: string,
  data: Partial<Timesheet>
): Promise<void> {
  const d = await getDb();
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  const allowed: (keyof Timesheet)[] = [
    "personName",
    "position",
    "fileName",
    "logoData",
    "periodFrom",
    "periodTo",
    "language",
    "projectId",
  ];

  for (const key of allowed) {
    if (key in data) {
      fields.push(`${key} = $${idx}`);
      values.push(data[key]);
      idx++;
    }
  }

  if (fields.length === 0) return;

  fields.push(`updatedAt = $${idx}`);
  values.push(new Date().toISOString());
  idx++;

  values.push(id);
  await d.execute(
    `UPDATE timesheets SET ${fields.join(", ")} WHERE id = $${idx}`,
    values
  );
}

export async function deleteTimesheet(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM timesheets WHERE id = $1", [id]);
}

export async function deleteAllTimesheets(): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM time_entries");
  await d.execute("DELETE FROM timesheets");
}

export async function duplicateTimesheet(id: string): Promise<Timesheet | null> {
  const original = await getTimesheet(id);
  if (!original) return null;

  const entries = await getTimesheetEntries(id);
  const newTs = await createTimesheet({
    ...original,
    fileName: original.fileName + " (copy)",
  });

  const d = await getDb();
  for (const entry of entries) {
    await d.execute(
      `INSERT INTO time_entries (id, date, descriptionText, hours, isTimerEntry, timerStartDate, taskUrl, timesheetId)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        uuidv4(),
        entry.date,
        entry.descriptionText,
        entry.hours,
        entry.isTimerEntry ? 1 : 0,
        entry.timerStartDate,
        entry.taskUrl,
        newTs.id,
      ]
    );
  }

  return newTs;
}

// ---- Time Entries ----

export async function getAllEntries(): Promise<TimeEntry[]> {
  const d = await getDb();
  const rows: any[] = await d.select("SELECT * FROM time_entries ORDER BY date ASC");
  return rows.map((r) => ({
    ...r,
    isTimerEntry: !!r.isTimerEntry,
    billable: r.billable !== 0,
  }));
}

export async function getTimesheetEntries(
  timesheetId: string
): Promise<TimeEntry[]> {
  const d = await getDb();
  const rows: any[] = await d.select(
    "SELECT * FROM time_entries WHERE timesheetId = $1 ORDER BY sortOrder ASC, date ASC",
    [timesheetId]
  );
  return rows.map((r) => ({
    ...r,
    isTimerEntry: !!r.isTimerEntry,
    billable: r.billable !== 0,
  }));
}

export async function createTimeEntry(
  data: Partial<TimeEntry> & { timesheetId: string }
): Promise<TimeEntry> {
  const d = await getDb();
  // Get next sortOrder
  const maxRows: any[] = await d.select(
    "SELECT COALESCE(MAX(sortOrder), -1) as maxOrder FROM time_entries WHERE timesheetId = $1",
    [data.timesheetId]
  );
  const nextOrder = (maxRows[0]?.maxOrder ?? -1) + 1;

  const entry: TimeEntry = {
    id: uuidv4(),
    date: data.date ?? new Date().toISOString(),
    descriptionText: data.descriptionText ?? "",
    hours: data.hours ?? 0,
    isTimerEntry: data.isTimerEntry ?? false,
    timerStartDate: data.timerStartDate ?? null,
    taskUrl: data.taskUrl ?? null,
    sortOrder: data.sortOrder ?? nextOrder,
    billable: data.billable ?? true,
    timesheetId: data.timesheetId,
  };
  await d.execute(
    `INSERT INTO time_entries (id, date, descriptionText, hours, isTimerEntry, timerStartDate, taskUrl, sortOrder, billable, timesheetId)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      entry.id,
      entry.date,
      entry.descriptionText,
      entry.hours,
      entry.isTimerEntry ? 1 : 0,
      entry.timerStartDate,
      entry.taskUrl,
      entry.sortOrder,
      entry.billable ? 1 : 0,
      entry.timesheetId,
    ]
  );
  // Update timesheet updatedAt
  await d.execute("UPDATE timesheets SET updatedAt = $1 WHERE id = $2", [
    new Date().toISOString(),
    entry.timesheetId,
  ]);
  return entry;
}

export async function updateTimeEntry(
  id: string,
  data: Partial<TimeEntry>
): Promise<void> {
  const d = await getDb();
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (data.date !== undefined) {
    fields.push(`date = $${idx++}`);
    values.push(data.date);
  }
  if (data.descriptionText !== undefined) {
    fields.push(`descriptionText = $${idx++}`);
    values.push(data.descriptionText);
  }
  if (data.hours !== undefined) {
    fields.push(`hours = $${idx++}`);
    values.push(data.hours);
  }
  if (data.taskUrl !== undefined) {
    fields.push(`taskUrl = $${idx++}`);
    values.push(data.taskUrl);
  }

  if (fields.length === 0) return;

  values.push(id);
  await d.execute(
    `UPDATE time_entries SET ${fields.join(", ")} WHERE id = $${idx}`,
    values
  );
}

export async function deleteTimeEntry(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM time_entries WHERE id = $1", [id]);
}

export async function deleteTimeEntries(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const d = await getDb();
  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
  await d.execute(`DELETE FROM time_entries WHERE id IN (${placeholders})`, ids);
}

export async function reorderEntries(orderedIds: string[]): Promise<void> {
  const d = await getDb();
  for (let i = 0; i < orderedIds.length; i++) {
    await d.execute("UPDATE time_entries SET sortOrder = $1 WHERE id = $2", [i, orderedIds[i]]);
  }
}

export async function getTimesheetTotalHours(
  timesheetId: string
): Promise<number> {
  const d = await getDb();
  const rows: { total: number }[] = await d.select(
    "SELECT COALESCE(SUM(hours), 0) as total FROM time_entries WHERE timesheetId = $1",
    [timesheetId]
  );
  return rows[0]?.total ?? 0;
}

// ---- Database Export/Import ----

export async function exportDatabase(): Promise<string> {
  const d = await getDb();
  const projects: Project[] = await d.select("SELECT * FROM projects");
  const timesheets: Timesheet[] = await d.select("SELECT * FROM timesheets");
  const entries: any[] = await d.select("SELECT * FROM time_entries");

  return JSON.stringify(
    {
      version: 1,
      projects,
      timesheets,
      entries: entries.map((e) => ({
        ...e,
        isTimerEntry: !!e.isTimerEntry,
      })),
    },
    null,
    2
  );
}

function validateImportData(data: any): void {
  if (!data || typeof data !== "object") throw new Error("Invalid import file: not an object");
  if (data.version !== undefined && data.version !== 1) throw new Error(`Unsupported version: ${data.version}`);
  for (const entry of data.entries ?? []) {
    if (typeof entry.hours === "number" && (!isFinite(entry.hours) || entry.hours < 0 || entry.hours > 10000)) {
      throw new Error(`Invalid hours value: ${entry.hours}`);
    }
    if (typeof entry.descriptionText === "string" && entry.descriptionText.length > 10000) {
      entry.descriptionText = entry.descriptionText.substring(0, 10000);
    }
  }
  for (const ts of data.timesheets ?? []) {
    if (typeof ts.personName === "string" && ts.personName.length > 500) {
      ts.personName = ts.personName.substring(0, 500);
    }
  }
}

export async function importDatabase(jsonStr: string): Promise<ImportResult> {
  const data = JSON.parse(jsonStr);
  validateImportData(data);
  const d = await getDb();

  const result: ImportResult = {
    projectsAdded: 0,
    timesheetsAdded: 0,
    entriesAdded: 0,
    duplicatesSkipped: 0,
  };

  // Import projects
  for (const p of data.projects ?? []) {
    const existing: any[] = await d.select(
      "SELECT id FROM projects WHERE id = $1",
      [p.id]
    );
    if (existing.length > 0) {
      result.duplicatesSkipped++;
      continue;
    }
    await d.execute(
      "INSERT INTO projects (id, name, colorHex, hourlyRate, createdAt) VALUES ($1,$2,$3,$4,$5)",
      [p.id, p.name, p.colorHex, p.hourlyRate ?? 0, p.createdAt]
    );
    result.projectsAdded++;
  }

  // Import timesheets
  for (const ts of data.timesheets ?? []) {
    const existing: any[] = await d.select(
      "SELECT id FROM timesheets WHERE id = $1",
      [ts.id]
    );
    if (existing.length > 0) {
      result.duplicatesSkipped++;
      continue;
    }
    await d.execute(
      `INSERT INTO timesheets (id, personName, position, fileName, logoData, periodFrom, periodTo, language, createdAt, updatedAt, projectId)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        ts.id,
        ts.personName,
        ts.position,
        ts.fileName,
        ts.logoData,
        ts.periodFrom,
        ts.periodTo,
        ts.language,
        ts.createdAt,
        ts.updatedAt,
        ts.projectId,
      ]
    );
    result.timesheetsAdded++;
  }

  // Import entries
  for (const e of data.entries ?? []) {
    const existing: any[] = await d.select(
      "SELECT id FROM time_entries WHERE id = $1",
      [e.id]
    );
    if (existing.length > 0) {
      result.duplicatesSkipped++;
      continue;
    }
    await d.execute(
      `INSERT INTO time_entries (id, date, descriptionText, hours, isTimerEntry, timerStartDate, taskUrl, timesheetId)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        e.id,
        e.date,
        e.descriptionText,
        e.hours,
        e.isTimerEntry ? 1 : 0,
        e.timerStartDate,
        e.taskUrl ?? null,
        e.timesheetId,
      ]
    );
    result.entriesAdded++;
  }

  return result;
}

// ---- Templates ----

export interface Template {
  id: string;
  name: string;
  entryDescriptions: string[];
  createdAt: string;
}

export async function getAllTemplates(): Promise<Template[]> {
  const d = await getDb();
  const rows: any[] = await d.select("SELECT * FROM templates ORDER BY name ASC");
  return rows.map((r) => ({
    ...r,
    entryDescriptions: JSON.parse(r.entryDescriptions || "[]"),
  }));
}

export async function createTemplate(name: string, descriptions: string[]): Promise<Template> {
  const d = await getDb();
  const t: Template = {
    id: uuidv4(),
    name,
    entryDescriptions: descriptions,
    createdAt: new Date().toISOString(),
  };
  await d.execute(
    "INSERT INTO templates (id, name, entryDescriptions, createdAt) VALUES ($1,$2,$3,$4)",
    [t.id, t.name, JSON.stringify(t.entryDescriptions), t.createdAt]
  );
  return t;
}

export async function deleteTemplate(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM templates WHERE id = $1", [id]);
}

// ---- Tags ----

export interface Tag {
  id: string;
  name: string;
  colorHex: string;
}

export async function getAllTags(): Promise<Tag[]> {
  const d = await getDb();
  return d.select("SELECT * FROM tags ORDER BY name ASC");
}

export async function createTag(name: string, colorHex: string): Promise<Tag> {
  const d = await getDb();
  const tag: Tag = { id: uuidv4(), name, colorHex };
  await d.execute("INSERT INTO tags (id, name, colorHex) VALUES ($1,$2,$3)", [tag.id, tag.name, tag.colorHex]);
  return tag;
}

export async function updateTag(id: string, name: string, colorHex: string): Promise<void> {
  const d = await getDb();
  await d.execute("UPDATE tags SET name = $1, colorHex = $2 WHERE id = $3", [name, colorHex, id]);
}

export async function deleteTag(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM tags WHERE id = $1", [id]);
}

export async function getEntryTags(entryId: string): Promise<Tag[]> {
  const d = await getDb();
  return d.select(
    "SELECT t.* FROM tags t JOIN entry_tags et ON t.id = et.tagId WHERE et.entryId = $1 ORDER BY t.name",
    [entryId]
  );
}

export async function setEntryTags(entryId: string, tagIds: string[]): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM entry_tags WHERE entryId = $1", [entryId]);
  for (const tagId of tagIds) {
    await d.execute("INSERT INTO entry_tags (entryId, tagId) VALUES ($1,$2)", [entryId, tagId]);
  }
}

export async function addEntryTag(entryId: string, tagId: string): Promise<void> {
  const d = await getDb();
  try {
    await d.execute("INSERT INTO entry_tags (entryId, tagId) VALUES ($1,$2)", [entryId, tagId]);
  } catch { /* already exists */ }
}

export async function removeEntryTag(entryId: string, tagId: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM entry_tags WHERE entryId = $1 AND tagId = $2", [entryId, tagId]);
}

export async function getEntriesByTag(tagId: string): Promise<TimeEntry[]> {
  const d = await getDb();
  const rows: any[] = await d.select(
    "SELECT te.* FROM time_entries te JOIN entry_tags et ON te.id = et.entryId WHERE et.tagId = $1 ORDER BY te.date DESC",
    [tagId]
  );
  return rows.map((r) => ({ ...r, isTimerEntry: !!r.isTimerEntry }));
}

// ---- Agenda ----

export interface AgendaItem {
  id: string;
  text: string;
  done: boolean;
  weekKey: string;
  projectId: string | null;
  sortOrder: number;
  createdAt: string;
}

/** Get Monday-based week key like "2026-W14" */
export function getWeekKey(date: Date = new Date()): string {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

export async function getAgendaItems(weekKey: string): Promise<AgendaItem[]> {
  const d = await getDb();
  const rows: any[] = await d.select(
    "SELECT * FROM agenda_items WHERE weekKey = $1 ORDER BY sortOrder ASC, createdAt ASC",
    [weekKey]
  );
  return rows.map((r) => ({ ...r, done: !!r.done }));
}

export async function createAgendaItem(text: string, weekKey: string, projectId: string | null = null): Promise<AgendaItem> {
  const d = await getDb();
  const maxRows: any[] = await d.select(
    "SELECT COALESCE(MAX(sortOrder), -1) as m FROM agenda_items WHERE weekKey = $1",
    [weekKey]
  );
  const item: AgendaItem = {
    id: uuidv4(),
    text,
    done: false,
    weekKey,
    projectId,
    sortOrder: (maxRows[0]?.m ?? -1) + 1,
    createdAt: new Date().toISOString(),
  };
  await d.execute(
    "INSERT INTO agenda_items (id, text, done, weekKey, projectId, sortOrder, createdAt) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [item.id, item.text, 0, item.weekKey, item.projectId, item.sortOrder, item.createdAt]
  );
  return item;
}

export async function updateAgendaItem(id: string, data: Partial<AgendaItem>): Promise<void> {
  const d = await getDb();
  if (data.text !== undefined) {
    await d.execute("UPDATE agenda_items SET text = $1 WHERE id = $2", [data.text, id]);
  }
  if (data.done !== undefined) {
    await d.execute("UPDATE agenda_items SET done = $1 WHERE id = $2", [data.done ? 1 : 0, id]);
  }
  if (data.projectId !== undefined) {
    await d.execute("UPDATE agenda_items SET projectId = $1 WHERE id = $2", [data.projectId, id]);
  }
}

export async function deleteAgendaItem(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM agenda_items WHERE id = $1", [id]);
}

// ---- Timesheet Status ----

export async function updateTimesheetStatus(id: string, status: TimesheetStatus): Promise<void> {
  const d = await getDb();
  await d.execute("UPDATE timesheets SET status = $1, updatedAt = $2 WHERE id = $3", [
    status,
    new Date().toISOString(),
    id,
  ]);
}

// ---- Activity Log ----

export async function logActivity(
  action: string,
  detail: string,
  targetType: string,
  targetId: string,
): Promise<void> {
  const d = await getDb();
  await d.execute(
    "INSERT INTO activity_log (id, action, detail, targetType, targetId, createdAt) VALUES ($1,$2,$3,$4,$5,$6)",
    [uuidv4(), action, detail, targetType, targetId, new Date().toISOString()]
  );
}

export async function getActivityLog(limit: number = 50): Promise<ActivityLogEntry[]> {
  const d = await getDb();
  return d.select("SELECT * FROM activity_log ORDER BY createdAt DESC LIMIT $1", [limit]);
}

export async function clearActivityLog(): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM activity_log");
}

// ---- Recurring Entries ----

export interface RecurringEntry {
  id: string;
  description: string;
  hours: number;
  timesheetId: string;
  frequency: "daily" | "weekly";
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat (for weekly)
  active: boolean;
  lastApplied: string | null;
  createdAt: string;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export { DAY_NAMES };

export async function getRecurringEntries(timesheetId: string): Promise<RecurringEntry[]> {
  const d = await getDb();
  const rows: any[] = await d.select(
    "SELECT * FROM recurring_entries WHERE timesheetId = $1 ORDER BY createdAt ASC",
    [timesheetId]
  );
  return rows.map((r) => ({ ...r, active: !!r.active }));
}

export async function getAllRecurringEntries(): Promise<RecurringEntry[]> {
  const d = await getDb();
  const rows: any[] = await d.select("SELECT * FROM recurring_entries WHERE active = 1 ORDER BY createdAt ASC");
  return rows.map((r) => ({ ...r, active: !!r.active }));
}

export async function createRecurringEntry(
  data: Omit<RecurringEntry, "id" | "active" | "lastApplied" | "createdAt">
): Promise<RecurringEntry> {
  const d = await getDb();
  const entry: RecurringEntry = {
    id: uuidv4(),
    ...data,
    active: true,
    lastApplied: null,
    createdAt: new Date().toISOString(),
  };
  await d.execute(
    "INSERT INTO recurring_entries (id, description, hours, timesheetId, frequency, dayOfWeek, active, lastApplied, createdAt) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [entry.id, entry.description, entry.hours, entry.timesheetId, entry.frequency, entry.dayOfWeek, 1, null, entry.createdAt]
  );
  return entry;
}

export async function updateRecurringEntry(id: string, data: Partial<RecurringEntry>): Promise<void> {
  const d = await getDb();
  if (data.active !== undefined) await d.execute("UPDATE recurring_entries SET active = $1 WHERE id = $2", [data.active ? 1 : 0, id]);
  if (data.description !== undefined) await d.execute("UPDATE recurring_entries SET description = $1 WHERE id = $2", [data.description, id]);
  if (data.hours !== undefined) await d.execute("UPDATE recurring_entries SET hours = $1 WHERE id = $2", [data.hours, id]);
  if (data.lastApplied !== undefined) await d.execute("UPDATE recurring_entries SET lastApplied = $1 WHERE id = $2", [data.lastApplied, id]);
}

export async function deleteRecurringEntry(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM recurring_entries WHERE id = $1", [id]);
}

/** Apply all active recurring entries for today. Call on app startup. */
export async function applyRecurringEntries(): Promise<number> {
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];
  const todayDow = today.getDay();

  const entries = await getAllRecurringEntries();
  let applied = 0;

  for (const re of entries) {
    // Skip if already applied today
    if (re.lastApplied === todayStr) continue;

    // Check frequency match
    if (re.frequency === "weekly" && re.dayOfWeek !== todayDow) continue;
    // daily always matches

    await createTimeEntry({
      timesheetId: re.timesheetId,
      date: today.toISOString(),
      descriptionText: re.description,
      hours: re.hours,
    });

    await updateRecurringEntry(re.id, { lastApplied: todayStr });
    applied++;
  }

  return applied;
}

// ---- Daily Notes ----

export interface DailyNote {
  id: string;
  dateKey: string;
  title: string;
  content: string;
  updatedAt: string;
}

export async function getDailyNote(dateKey: string): Promise<DailyNote | null> {
  const d = await getDb();
  const rows: DailyNote[] = await d.select("SELECT * FROM daily_notes WHERE dateKey = $1", [dateKey]);
  return rows[0] ?? null;
}

export async function saveDailyNote(dateKey: string, title: string, content: string): Promise<DailyNote> {
  const d = await getDb();
  const existing = await getDailyNote(dateKey);
  const now = new Date().toISOString();
  if (existing) {
    await d.execute("UPDATE daily_notes SET title = $1, content = $2, updatedAt = $3 WHERE dateKey = $4", [title, content, now, dateKey]);
    return { ...existing, title, content, updatedAt: now };
  }
  const note: DailyNote = { id: uuidv4(), dateKey, title, content, updatedAt: now };
  await d.execute(
    "INSERT INTO daily_notes (id, dateKey, title, content, updatedAt) VALUES ($1,$2,$3,$4,$5)",
    [note.id, note.dateKey, note.title, note.content, note.updatedAt]
  );
  return note;
}

export async function getRecentNotes(limit: number = 30): Promise<DailyNote[]> {
  const d = await getDb();
  return d.select("SELECT * FROM daily_notes WHERE content != '' ORDER BY dateKey DESC LIMIT $1", [limit]);
}

// ---- Comments ----

export interface EntryComment {
  id: string;
  entryId: string;
  text: string;
  author: string;
  createdAt: string;
}

export async function getEntryComments(entryId: string): Promise<EntryComment[]> {
  const d = await getDb();
  return d.select("SELECT * FROM entry_comments WHERE entryId = $1 ORDER BY createdAt ASC", [entryId]);
}

export async function createEntryComment(entryId: string, text: string, author?: string): Promise<EntryComment> {
  const d = await getDb();
  const comment: EntryComment = {
    id: uuidv4(),
    entryId,
    text,
    author: author ?? localStorage.getItem("lastPersonName") ?? "",
    createdAt: new Date().toISOString(),
  };
  await d.execute(
    "INSERT INTO entry_comments (id, entryId, text, author, createdAt) VALUES ($1,$2,$3,$4,$5)",
    [comment.id, comment.entryId, comment.text, comment.author, comment.createdAt]
  );
  return comment;
}

export async function deleteEntryComment(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM entry_comments WHERE id = $1", [id]);
}

export async function getEntryCommentCount(entryId: string): Promise<number> {
  const d = await getDb();
  const rows: { count: number }[] = await d.select(
    "SELECT COUNT(*) as count FROM entry_comments WHERE entryId = $1",
    [entryId]
  );
  return rows[0]?.count ?? 0;
}

// ---- Bug Reports ----

export interface BugReport {
  id: string;
  title: string;
  description: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "in_progress" | "resolved" | "closed";
  createdAt: string;
  updatedAt: string;
}

export async function getAllBugReports(): Promise<BugReport[]> {
  const d = await getDb();
  return d.select("SELECT * FROM bug_reports ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'resolved' THEN 2 ELSE 3 END, createdAt DESC");
}

export async function createBugReport(title: string, description: string, severity: BugReport["severity"]): Promise<BugReport> {
  const d = await getDb();
  const now = new Date().toISOString();
  const bug: BugReport = { id: uuidv4(), title, description, severity, status: "open", createdAt: now, updatedAt: now };
  await d.execute(
    "INSERT INTO bug_reports (id, title, description, severity, status, createdAt, updatedAt) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [bug.id, bug.title, bug.description, bug.severity, bug.status, bug.createdAt, bug.updatedAt]
  );
  return bug;
}

export async function updateBugReport(id: string, data: Partial<BugReport>): Promise<void> {
  const d = await getDb();
  const now = new Date().toISOString();
  if (data.status !== undefined) await d.execute("UPDATE bug_reports SET status = $1, updatedAt = $2 WHERE id = $3", [data.status, now, id]);
  if (data.title !== undefined) await d.execute("UPDATE bug_reports SET title = $1, updatedAt = $2 WHERE id = $3", [data.title, now, id]);
  if (data.description !== undefined) await d.execute("UPDATE bug_reports SET description = $1, updatedAt = $2 WHERE id = $3", [data.description, now, id]);
  if (data.severity !== undefined) await d.execute("UPDATE bug_reports SET severity = $1, updatedAt = $2 WHERE id = $3", [data.severity, now, id]);
}

export async function deleteBugReport(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM bug_reports WHERE id = $1", [id]);
}

// ---- Clients ----

import type { Client, Favorite } from "../types/models";

export async function getAllClients(): Promise<Client[]> {
  const d = await getDb();
  return d.select("SELECT * FROM clients ORDER BY name ASC");
}

export async function createClient(data: Partial<Client>): Promise<Client> {
  const d = await getDb();
  const client: Client = {
    id: uuidv4(),
    name: data.name ?? "",
    email: data.email ?? "",
    phone: data.phone ?? "",
    address: data.address ?? "",
    createdAt: new Date().toISOString(),
  };
  await d.execute(
    "INSERT INTO clients (id, name, email, phone, address, createdAt) VALUES ($1,$2,$3,$4,$5,$6)",
    [client.id, client.name, client.email, client.phone, client.address, client.createdAt]
  );
  return client;
}

export async function updateClient(id: string, data: Partial<Client>): Promise<void> {
  const d = await getDb();
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;
  for (const key of ["name", "email", "phone", "address"] as const) {
    if (data[key] !== undefined) { fields.push(`${key} = $${idx++}`); values.push(data[key]); }
  }
  if (fields.length === 0) return;
  values.push(id);
  await d.execute(`UPDATE clients SET ${fields.join(", ")} WHERE id = $${idx}`, values);
}

export async function deleteClient(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("UPDATE projects SET clientId = NULL WHERE clientId = $1", [id]);
  await d.execute("DELETE FROM clients WHERE id = $1", [id]);
}

// ---- Favorites ----

export async function getAllFavorites(): Promise<Favorite[]> {
  const d = await getDb();
  return d.select("SELECT * FROM favorites ORDER BY sortOrder ASC");
}

export async function createFavorite(description: string, hours: number, projectId: string | null): Promise<Favorite> {
  const d = await getDb();
  const maxRows: any[] = await d.select("SELECT COALESCE(MAX(sortOrder), -1) as m FROM favorites");
  const fav: Favorite = { id: uuidv4(), description, hours, projectId, sortOrder: (maxRows[0]?.m ?? -1) + 1 };
  await d.execute(
    "INSERT INTO favorites (id, description, hours, projectId, sortOrder) VALUES ($1,$2,$3,$4,$5)",
    [fav.id, fav.description, fav.hours, fav.projectId, fav.sortOrder]
  );
  return fav;
}

export async function deleteFavorite(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM favorites WHERE id = $1", [id]);
}

// ---- Pinned Timesheets ----

export async function toggleTimesheetPin(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("UPDATE timesheets SET pinned = CASE WHEN pinned = 1 THEN 0 ELSE 1 END WHERE id = $1", [id]);
}

// ---- Bulk Edit ----

export async function bulkUpdateEntries(ids: string[], data: { projectId?: string; date?: string; hours?: number; billable?: boolean }): Promise<void> {
  const d = await getDb();
  for (const id of ids) {
    // Entry doesn't have projectId directly, but we can update other fields
    if (data.date !== undefined) await d.execute("UPDATE time_entries SET date = $1 WHERE id = $2", [data.date, id]);
    if (data.hours !== undefined) await d.execute("UPDATE time_entries SET hours = $1 WHERE id = $2", [data.hours, id]);
    if (data.billable !== undefined) await d.execute("UPDATE time_entries SET billable = $1 WHERE id = $2", [data.billable ? 1 : 0, id]);
  }
}

// ---- Duplicate Week ----

export async function duplicateWeekEntries(timesheetId: string): Promise<number> {
  const d = await getDb();
  const now = new Date();
  const dayOfWeek = now.getDay();
  const mondayThis = new Date(now);
  mondayThis.setDate(now.getDate() - ((dayOfWeek + 6) % 7));
  mondayThis.setHours(0, 0, 0, 0);

  const mondayLast = new Date(mondayThis);
  mondayLast.setDate(mondayLast.getDate() - 7);
  const sundayLast = new Date(mondayThis);
  sundayLast.setDate(sundayLast.getDate() - 1);
  sundayLast.setHours(23, 59, 59, 999);

  const entries: any[] = await d.select(
    "SELECT * FROM time_entries WHERE timesheetId = $1 AND date >= $2 AND date <= $3",
    [timesheetId, mondayLast.toISOString(), sundayLast.toISOString()]
  );

  let count = 0;
  for (const e of entries) {
    const oldDate = new Date(e.date);
    const newDate = new Date(oldDate);
    newDate.setDate(newDate.getDate() + 7);
    await d.execute(
      "INSERT INTO time_entries (id, date, descriptionText, hours, isTimerEntry, timerStartDate, taskUrl, sortOrder, billable, timesheetId) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [uuidv4(), newDate.toISOString(), e.descriptionText, e.hours, 0, null, e.taskUrl, e.sortOrder ?? 0, e.billable ?? 1, timesheetId]
    );
    count++;
  }
  return count;
}

// ---- Overtime ----

export async function getOvertimeData(year: number, month: number | null): Promise<{ date: string; hours: number; overtime: number }[]> {
  const d = await getDb();
  const dailyLimit = parseFloat(localStorage.getItem("overtimeDailyLimit") ?? "8");
  let query = "SELECT date, SUM(hours) as total FROM time_entries WHERE strftime('%Y', date) = $1";
  const params: unknown[] = [String(year)];
  if (month !== null) {
    query += " AND CAST(strftime('%m', date) AS INTEGER) = $2";
    params.push(month + 1);
  }
  query += " GROUP BY date ORDER BY date";
  const rows: { date: string; total: number }[] = await d.select(query, params);
  return rows.map((r) => ({
    date: r.date,
    hours: r.total,
    overtime: Math.max(0, r.total - dailyLimit),
  }));
}

// ---- Kanban Tasks ----

export type KanbanStatus = "todo" | "in_progress" | "done" | "archived";
export type KanbanPriority = "low" | "medium" | "high" | "urgent";

export interface KanbanTask {
  id: string;
  title: string;
  description: string;
  status: KanbanStatus;
  priority: KanbanPriority;
  projectId: string | null;
  dueDate: string | null;
  sortOrder: number;
  timesheetId: string | null;
  createdAt: string;
  updatedAt: string;
}

export const KANBAN_COLUMNS: { id: KanbanStatus; label: string }[] = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
  { id: "archived", label: "Archived" },
];

export async function getKanbanTasks(projectId?: string | null): Promise<KanbanTask[]> {
  const d = await getDb();
  if (projectId) {
    return d.select("SELECT * FROM kanban_tasks WHERE projectId = $1 ORDER BY sortOrder ASC", [projectId]);
  }
  return d.select("SELECT * FROM kanban_tasks ORDER BY sortOrder ASC");
}

export async function createKanbanTask(data: Partial<KanbanTask>): Promise<KanbanTask> {
  const d = await getDb();
  const maxRows: any[] = await d.select(
    "SELECT COALESCE(MAX(sortOrder), -1) as m FROM kanban_tasks WHERE status = $1",
    [data.status ?? "todo"]
  );
  const now = new Date().toISOString();
  const task: KanbanTask = {
    id: uuidv4(),
    title: data.title ?? "",
    description: data.description ?? "",
    status: data.status ?? "todo",
    priority: data.priority ?? "medium",
    projectId: data.projectId ?? null,
    dueDate: data.dueDate ?? null,
    sortOrder: (maxRows[0]?.m ?? -1) + 1,
    timesheetId: data.timesheetId ?? null,
    createdAt: now,
    updatedAt: now,
  };
  await d.execute(
    `INSERT INTO kanban_tasks (id, title, description, status, priority, projectId, dueDate, sortOrder, timesheetId, createdAt, updatedAt)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [task.id, task.title, task.description, task.status, task.priority, task.projectId, task.dueDate, task.sortOrder, task.timesheetId, task.createdAt, task.updatedAt]
  );
  return task;
}

export async function updateKanbanTask(id: string, data: Partial<KanbanTask>): Promise<void> {
  const d = await getDb();
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  const allowed: (keyof KanbanTask)[] = ["title", "description", "status", "priority", "projectId", "dueDate", "sortOrder", "timesheetId"];
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields.push(`${key} = $${idx++}`);
      values.push(data[key]);
    }
  }
  if (fields.length === 0) return;

  fields.push(`updatedAt = $${idx++}`);
  values.push(new Date().toISOString());
  values.push(id);

  await d.execute(`UPDATE kanban_tasks SET ${fields.join(", ")} WHERE id = $${idx}`, values);
}

export async function deleteKanbanTask(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM kanban_tasks WHERE id = $1", [id]);
}

// ---- Leave / Time Off ----

export type LeaveType = "vacation" | "sick" | "holiday" | "personal" | "other";

export interface LeaveEntry {
  id: string;
  type: LeaveType;
  dateFrom: string;
  dateTo: string;
  note: string;
  createdAt: string;
}

export const LEAVE_TYPES: { id: LeaveType; label: string; emoji: string }[] = [
  { id: "vacation", label: "Vacation", emoji: "🏖" },
  { id: "sick", label: "Sick Leave", emoji: "🤒" },
  { id: "holiday", label: "Holiday", emoji: "🎉" },
  { id: "personal", label: "Personal", emoji: "🏠" },
  { id: "other", label: "Other", emoji: "📋" },
];

export async function getLeaveEntries(year?: number): Promise<LeaveEntry[]> {
  const d = await getDb();
  if (year) {
    return d.select("SELECT * FROM leave_entries WHERE dateFrom LIKE $1 ORDER BY dateFrom DESC", [`${year}%`]);
  }
  return d.select("SELECT * FROM leave_entries ORDER BY dateFrom DESC");
}

export async function createLeaveEntry(data: Partial<LeaveEntry>): Promise<LeaveEntry> {
  const d = await getDb();
  const entry: LeaveEntry = {
    id: uuidv4(),
    type: (data.type as LeaveType) ?? "vacation",
    dateFrom: data.dateFrom ?? new Date().toISOString().split("T")[0],
    dateTo: data.dateTo ?? new Date().toISOString().split("T")[0],
    note: data.note ?? "",
    createdAt: new Date().toISOString(),
  };
  await d.execute(
    "INSERT INTO leave_entries (id, type, dateFrom, dateTo, note, createdAt) VALUES ($1,$2,$3,$4,$5,$6)",
    [entry.id, entry.type, entry.dateFrom, entry.dateTo, entry.note, entry.createdAt]
  );
  return entry;
}

export async function deleteLeaveEntry(id: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM leave_entries WHERE id = $1", [id]);
}

// ---- Batch Queries (avoid N+1) ----

/** Get total hours per timesheet in one query */
export async function getAllTimesheetHours(): Promise<Record<string, number>> {
  const d = await getDb();
  const rows: { timesheetId: string; total: number }[] = await d.select(
    "SELECT timesheetId, COALESCE(SUM(hours), 0) as total FROM time_entries GROUP BY timesheetId"
  );
  const map: Record<string, number> = {};
  for (const r of rows) map[r.timesheetId] = r.total;
  return map;
}

/** Get today's entries across all timesheets */
export async function getTodayEntries(): Promise<TimeEntry[]> {
  const d = await getDb();
  const today = new Date().toISOString().split("T")[0];
  const rows: any[] = await d.select(
    "SELECT * FROM time_entries WHERE date(date) = $1 ORDER BY date ASC",
    [today]
  );
  return rows.map((r) => ({ ...r, isTimerEntry: !!r.isTimerEntry, billable: !!r.billable }));
}

/** Get entries for a date range across all timesheets */
export async function getEntriesInRange(from: string, to: string): Promise<TimeEntry[]> {
  const d = await getDb();
  const rows: any[] = await d.select(
    "SELECT * FROM time_entries WHERE date(date) >= $1 AND date(date) <= $2 ORDER BY date ASC",
    [from, to]
  );
  return rows.map((r) => ({ ...r, isTimerEntry: !!r.isTimerEntry, billable: !!r.billable }));
}

/** Get project hours summary */
export async function getProjectHoursSummary(): Promise<{ projectId: string | null; hours: number; entryCount: number }[]> {
  const d = await getDb();
  return d.select(`
    SELECT t.projectId, COALESCE(SUM(te.hours), 0) as hours, COUNT(te.id) as entryCount
    FROM time_entries te
    JOIN timesheets t ON te.timesheetId = t.id
    GROUP BY t.projectId
  `);
}

// ---- App Settings (replace localStorage) ----

export async function getSetting(key: string): Promise<string | null> {
  const d = await getDb();
  try {
    const rows: { value: string }[] = await d.select(
      "SELECT value FROM app_settings WHERE key = $1", [key]
    );
    return rows[0]?.value ?? null;
  } catch {
    // Table might not exist yet
    return null;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  const d = await getDb();
  try {
    await d.execute(
      "INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = $2",
      [key, value]
    );
  } catch {
    // Table might not exist
  }
}
