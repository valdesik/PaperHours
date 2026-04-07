import { useEffect, useState } from "react";

export interface UpdateInfo {
  available: boolean;
  version?: string;
  body?: string;
}

export function useAutoUpdate() {
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo>({ available: false });
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);

  async function checkForUpdate() {
    try {
      setChecking(true);
      const { check } = await import("@tauri-apps/plugin-updater");
      const update = await check();
      if (update) {
        setUpdateInfo({
          available: true,
          version: update.version,
          body: update.body ?? undefined,
        });
      } else {
        setUpdateInfo({ available: false });
      }
    } catch {
      // Updater not configured or no network
      setUpdateInfo({ available: false });
    } finally {
      setChecking(false);
    }
  }

  async function installUpdate() {
    try {
      setInstalling(true);
      const { check } = await import("@tauri-apps/plugin-updater");
      const update = await check();
      if (update) {
        await update.downloadAndInstall();
        // Relaunch after install
        const { relaunch } = await import("@tauri-apps/plugin-process");
        await relaunch();
      }
    } catch {
      setInstalling(false);
    }
  }

  // Check on startup (after 5s delay)
  useEffect(() => {
    const timer = setTimeout(checkForUpdate, 5000);
    return () => clearTimeout(timer);
  }, []);

  return { updateInfo, checking, installing, checkForUpdate, installUpdate };
}
