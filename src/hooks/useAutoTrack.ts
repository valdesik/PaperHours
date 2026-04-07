import { useState, useEffect, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Project } from "../types/models";

export interface AutoTrackConfig {
  enabled: boolean;
  intervalSeconds: number;
  trackedApps: string[];
  projectMappings: Record<string, string>;
}

export interface ActiveWindowInfo {
  app: string;
  title: string;
}

export interface AutoTrackState {
  currentApp: string | null;
  currentProject: string | null;
  detectedProjectName: string | null;
  trackingSeconds: number;
  isTracking: boolean;
}

/** Accumulated seconds per project id, keyed by date */
export interface DailyLog {
  date: string; // YYYY-MM-DD
  projects: Record<string, number>; // projectId -> seconds
}

const DEFAULT_TRACKED_APPS = ["PhpStorm", "WebStorm", "IntelliJ IDEA", "PyCharm", "Code", "Cursor", "Xcode", "Android Studio", "GoLand", "RubyMine", "CLion", "Rider", "DataGrip", "Fleet"];

const CONFIG_KEY = "autoTrackConfig";
const LOG_KEY = "autoTrackDailyLog";

export function loadAutoTrackConfig(): AutoTrackConfig {
  try {
    const stored = localStorage.getItem(CONFIG_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return {
    enabled: false,
    intervalSeconds: 15,
    trackedApps: DEFAULT_TRACKED_APPS,
    projectMappings: {},
  };
}

export function saveAutoTrackConfig(config: AutoTrackConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadDailyLog(): DailyLog {
  try {
    const stored = localStorage.getItem(LOG_KEY);
    if (stored) {
      const log: DailyLog = JSON.parse(stored);
      // Reset if it's a new day
      if (log.date === todayKey()) return log;
    }
  } catch {}
  return { date: todayKey(), projects: {} };
}

function saveDailyLog(log: DailyLog) {
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
}

export function clearDailyLog() {
  localStorage.setItem(LOG_KEY, JSON.stringify({ date: todayKey(), projects: {} }));
}

export function resetAutoTrackConfig() {
  localStorage.removeItem(CONFIG_KEY);
}

/**
 * Extract project name from IDE window title.
 *   PhpStorm: "suppli – src/App.php – PhpStorm"
 *   VS Code:  "App.tsx — paper-hours — Visual Studio Code"
 */
function extractProjectName(app: string, title: string): string | null {
  if (!title) return null;
  const separators = [" \u2013 ", " \u2014 ", " - "];
  for (const sep of separators) {
    const parts = title.split(sep).map((s) => s.trim());
    if (parts.length < 2) continue;
    if (app.includes("Code") || app.includes("Cursor")) {
      return parts.length >= 3 ? parts[parts.length - 2] : parts[0];
    }
    return parts[0];
  }
  return null;
}

function matchToProject(
  detected: string,
  projects: Project[],
  mappings: Record<string, string>
): Project | null {
  const mappedId = mappings[detected.toLowerCase()];
  if (mappedId) {
    const p = projects.find((p) => p.id === mappedId);
    if (p) return p;
  }
  const lower = detected.toLowerCase();
  const exact = projects.find((p) => p.name.toLowerCase() === lower);
  if (exact) return exact;
  const contains = projects.find(
    (p) => lower.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(lower)
  );
  return contains ?? null;
}

export function useAutoTrack(projects: Project[]) {
  const [config, setConfig] = useState<AutoTrackConfig>(loadAutoTrackConfig);
  const [state, setState] = useState<AutoTrackState>({
    currentApp: null,
    currentProject: null,
    detectedProjectName: null,
    trackingSeconds: 0,
    isTracking: false,
  });
  const [dailyLog, setDailyLog] = useState<DailyLog>(loadDailyLog);

  const trackingRef = useRef({ projectId: null as string | null, seconds: 0 });
  const configRef = useRef(config);
  configRef.current = config;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  const updateConfig = useCallback((patch: Partial<AutoTrackConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAutoTrackConfig(next);
      return next;
    });
  }, []);

  const addMapping = useCallback((detectedName: string, projectId: string) => {
    setConfig((prev) => {
      const next = {
        ...prev,
        projectMappings: { ...prev.projectMappings, [detectedName.toLowerCase()]: projectId },
      };
      saveAutoTrackConfig(next);
      return next;
    });
  }, []);

  const clearLog = useCallback(() => {
    clearDailyLog();
    setDailyLog({ date: todayKey(), projects: {} });
  }, []);

  const resetProjectLog = useCallback((projectId: string) => {
    setDailyLog((prev) => {
      const next = { ...prev, projects: { ...prev.projects } };
      delete next.projects[projectId];
      saveDailyLog(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!config.enabled) {
      setState((s) => ({ ...s, isTracking: false, currentApp: null, currentProject: null, detectedProjectName: null }));
      return;
    }

    const poll = async () => {
      try {
        const win: ActiveWindowInfo = await invoke("get_active_window");
        // Skip when PaperHours itself is frontmost
        if (win.app === "pdf-gen-tauri" || win.app === "PaperHours") return;
        const cfg = configRef.current;
        const isTrackedApp = cfg.trackedApps.some(
          (a) => win.app.toLowerCase().includes(a.toLowerCase())
        );

        if (!isTrackedApp) {
          setState((s) => ({
            ...s, currentApp: win.app, isTracking: false,
            detectedProjectName: null, currentProject: null,
          }));
          trackingRef.current.projectId = null;
          return;
        }

        const detected = extractProjectName(win.app, win.title);
        const matched = detected
          ? matchToProject(detected, projectsRef.current, cfg.projectMappings)
          : null;

        if (matched) {
          if (trackingRef.current.projectId === matched.id) {
            trackingRef.current.seconds += cfg.intervalSeconds;
          } else {
            trackingRef.current = { projectId: matched.id, seconds: cfg.intervalSeconds };
          }
          // Persist to daily log
          setDailyLog((prev) => {
            const key = todayKey();
            const log: DailyLog = prev.date === key ? { ...prev } : { date: key, projects: {} };
            log.projects = { ...log.projects };
            log.projects[matched.id] = (log.projects[matched.id] ?? 0) + cfg.intervalSeconds;
            saveDailyLog(log);
            return log;
          });
        } else {
          trackingRef.current.projectId = null;
          trackingRef.current.seconds = 0;
        }

        setState({
          currentApp: win.app,
          detectedProjectName: detected,
          currentProject: matched?.id ?? null,
          trackingSeconds: trackingRef.current.seconds,
          isTracking: !!matched,
        });
      } catch {}
    };

    poll();
    const id = setInterval(poll, config.intervalSeconds * 1000);
    return () => clearInterval(id);
  }, [config.enabled, config.intervalSeconds]);

  return {
    config,
    updateConfig,
    addMapping,
    state,
    dailyLog,
    clearLog,
    resetProjectLog,
  };
}
