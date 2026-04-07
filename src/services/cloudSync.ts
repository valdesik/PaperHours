/**
 * Cloud Sync service for PaperHours.
 *
 * Syncs local SQLite data to a remote PostgreSQL database (Neon, Supabase, etc.)
 * Uses a simple REST API approach — the user provides their connection URL.
 *
 * Architecture:
 * - Local SQLite is the source of truth
 * - Each record has an `id` (UUID) which is the same in both DBs
 * - Sync is manual (push/pull) not real-time
 * - Conflict resolution: last-write-wins based on updatedAt
 */

export interface SyncConfig {
  enabled: boolean;
  apiUrl: string;     // REST endpoint URL (e.g. Neon serverless driver URL or custom API)
  apiKey: string;     // Auth token
  lastSyncAt: string | null;
}

export function loadSyncConfig(): SyncConfig {
  try {
    const stored = localStorage.getItem("syncConfig");
    if (stored) return JSON.parse(stored);
  } catch {}
  return { enabled: false, apiUrl: "", apiKey: "", lastSyncAt: null };
}

export function saveSyncConfig(config: SyncConfig) {
  localStorage.setItem("syncConfig", JSON.stringify(config));
}

export type SyncStatus = "idle" | "syncing" | "success" | "error";

export interface SyncResult {
  pushed: number;
  pulled: number;
  conflicts: number;
  error?: string;
}

/**
 * Push local data to remote.
 * This sends all local data as a JSON payload to the configured API endpoint.
 * The remote API should handle upserts.
 */
export async function pushToCloud(localData: string): Promise<SyncResult> {
  const config = loadSyncConfig();
  if (!config.enabled || !config.apiUrl) {
    return { pushed: 0, pulled: 0, conflicts: 0, error: "Sync not configured" };
  }

  try {
    const resp = await fetch(`${config.apiUrl}/sync/push`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${config.apiKey}`,
      },
      body: localData,
    });

    if (!resp.ok) {
      return { pushed: 0, pulled: 0, conflicts: 0, error: `HTTP ${resp.status}: ${await resp.text()}` };
    }

    const result = await resp.json();
    const newConfig = { ...config, lastSyncAt: new Date().toISOString() };
    saveSyncConfig(newConfig);

    return {
      pushed: result.pushed ?? 0,
      pulled: 0,
      conflicts: result.conflicts ?? 0,
    };
  } catch (err: unknown) {
    return { pushed: 0, pulled: 0, conflicts: 0, error: String(err) };
  }
}

/**
 * Pull remote data to local.
 * Fetches all data from the remote API and returns it for the caller to merge.
 */
export async function pullFromCloud(): Promise<{ data: string | null; error?: string }> {
  const config = loadSyncConfig();
  if (!config.enabled || !config.apiUrl) {
    return { data: null, error: "Sync not configured" };
  }

  try {
    const resp = await fetch(`${config.apiUrl}/sync/pull`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${config.apiKey}`,
      },
    });

    if (!resp.ok) {
      return { data: null, error: `HTTP ${resp.status}: ${await resp.text()}` };
    }

    const data = await resp.text();
    const newConfig = { ...config, lastSyncAt: new Date().toISOString() };
    saveSyncConfig(newConfig);

    return { data };
  } catch (err: unknown) {
    return { data: null, error: String(err) };
  }
}

/**
 * Full sync: push local, then pull remote changes.
 */
export async function fullSync(localData: string): Promise<SyncResult> {
  const pushResult = await pushToCloud(localData);
  if (pushResult.error) return pushResult;

  const pullResult = await pullFromCloud();
  if (pullResult.error) {
    return { ...pushResult, error: pullResult.error };
  }

  return {
    pushed: pushResult.pushed,
    pulled: pullResult.data ? 1 : 0,
    conflicts: pushResult.conflicts,
  };
}
