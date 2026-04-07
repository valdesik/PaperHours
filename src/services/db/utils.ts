import { getDb } from "./connection";

/** Safe migration — ignores if column/table already exists */
export async function migrate(sql: string): Promise<void> {
  const d = await getDb();
  try {
    await d.execute(sql);
  } catch {
    // Already exists
  }
}

/** Format date for display */
export function formatDateDisplay(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getFullYear()}`;
}
