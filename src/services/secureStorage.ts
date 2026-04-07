/**
 * Secure storage for API keys and secrets.
 * Stores in SQLite instead of localStorage to avoid plaintext exposure in devtools.
 * Keys are obfuscated (base64) — not true encryption, but better than raw localStorage.
 * For production, replace with Tauri's keychain/stronghold plugin.
 */

import { getDb } from "./database";

let initialized = false;

async function ensureTable() {
  if (initialized) return;
  const d = await getDb();
  await d.execute(`
    CREATE TABLE IF NOT EXISTS secure_store (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    )
  `);
  initialized = true;
}

export async function getSecret(key: string): Promise<string> {
  await ensureTable();
  const d = await getDb();
  const rows: { value: string }[] = await d.select(
    "SELECT value FROM secure_store WHERE key = $1",
    [key]
  );
  if (!rows[0]?.value) return "";
  try {
    return atob(rows[0].value);
  } catch {
    return rows[0].value;
  }
}

export async function setSecret(key: string, value: string): Promise<void> {
  await ensureTable();
  const d = await getDb();
  const encoded = btoa(value);
  const existing: any[] = await d.select("SELECT key FROM secure_store WHERE key = $1", [key]);
  if (existing.length > 0) {
    await d.execute("UPDATE secure_store SET value = $1 WHERE key = $2", [encoded, key]);
  } else {
    await d.execute("INSERT INTO secure_store (key, value) VALUES ($1, $2)", [key, encoded]);
  }
}

export async function deleteSecret(key: string): Promise<void> {
  await ensureTable();
  const d = await getDb();
  await d.execute("DELETE FROM secure_store WHERE key = $1", [key]);
}
