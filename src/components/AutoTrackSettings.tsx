import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { loadAutoTrackConfig, saveAutoTrackConfig, resetAutoTrackConfig, clearDailyLog, type AutoTrackConfig, type ActiveWindowInfo } from "../hooks/useAutoTrack";
import { getAllProjects } from "../services/database";
import type { Project } from "../types/models";

/** Extract project name from window title (same logic as useAutoTrack) */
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

function matchProject(detected: string, projects: Project[], mappings: Record<string, string>): Project | null {
  const mappedId = mappings[detected.toLowerCase()];
  if (mappedId) { const p = projects.find((p) => p.id === mappedId); if (p) return p; }
  const lower = detected.toLowerCase();
  const exact = projects.find((p) => p.name.toLowerCase() === lower);
  if (exact) return exact;
  const contains = projects.find((p) => lower.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(lower));
  return contains ?? null;
}

export default function AutoTrackSettings() {
  const [config, setConfig] = useState<AutoTrackConfig>(loadAutoTrackConfig);
  const [projects, setProjects] = useState<Project[]>([]);
  const [newApp, setNewApp] = useState("");
  const [liveWindow, setLiveWindow] = useState<ActiveWindowInfo | null>(null);

  useEffect(() => {
    getAllProjects().then(setProjects).catch(() => {});
  }, []);

  // Live polling for preview
  const configRef = useRef(config);
  configRef.current = config;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const win: ActiveWindowInfo = await invoke("get_active_window");
        // Don't show PaperHours itself
        if (!cancelled && win.app !== "pdf-gen-tauri" && win.app !== "PaperHours") {
          setLiveWindow(win);
        }
      } catch {}
    };
    poll();
    const id = setInterval(poll, 5000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  function update(patch: Partial<AutoTrackConfig>) {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAutoTrackConfig(next);
      return next;
    });
  }

  function removeMapping(key: string) {
    const next = { ...config.projectMappings };
    delete next[key];
    update({ projectMappings: next });
  }

  function addMapping(detectedName: string, projectId: string) {
    update({
      projectMappings: { ...config.projectMappings, [detectedName.toLowerCase()]: projectId },
    });
  }

  // Live detection results
  const isTrackedApp = liveWindow ? config.trackedApps.some((a) => liveWindow.app.toLowerCase().includes(a.toLowerCase())) : false;
  const detectedName = liveWindow && isTrackedApp ? extractProjectName(liveWindow.app, liveWindow.title) : null;
  const matchedProject = detectedName ? matchProject(detectedName, projects, config.projectMappings) : null;

  return (
    <section className="settings-section">
      <h3 className="settings-section-title">Auto-Track</h3>
      <p className="settings-hint">
        Detects your active IDE window and tracks which project you're working on.
      </p>

      {/* Live preview — always visible */}
      <div style={{
        background: "var(--control-bg)",
        borderRadius: 8,
        padding: 12,
        marginBottom: 16,
        fontSize: 12,
        lineHeight: 1.8,
      }}>
        <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--text-tertiary)" }}>
          Live preview
        </div>
        {liveWindow ? (
          <>
            <div>
              <span style={{ color: "var(--text-tertiary)" }}>App: </span>
              <span style={{ fontWeight: 500 }}>{liveWindow.app}</span>
              {isTrackedApp ? (
                <span style={{ color: "var(--success)", marginLeft: 6, fontSize: 10 }}>tracked</span>
              ) : (
                <span style={{ color: "var(--text-tertiary)", marginLeft: 6, fontSize: 10 }}>not tracked</span>
              )}
            </div>
            <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <span style={{ color: "var(--text-tertiary)" }}>Window: </span>
              <span>{liveWindow.title || "(no title)"}</span>
            </div>
            {isTrackedApp && (
              <>
                <div>
                  <span style={{ color: "var(--text-tertiary)" }}>Detected folder: </span>
                  {detectedName ? (
                    <code style={{ background: "var(--bg-secondary)", padding: "1px 5px", borderRadius: 3 }}>{detectedName}</code>
                  ) : (
                    <span style={{ color: "var(--warning)" }}>could not parse</span>
                  )}
                </div>
                <div>
                  <span style={{ color: "var(--text-tertiary)" }}>Matched project: </span>
                  {matchedProject ? (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 500 }}>
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: matchedProject.colorHex, display: "inline-block" }} />
                      {matchedProject.name}
                    </span>
                  ) : detectedName ? (
                    <span style={{ color: "var(--warning)" }}>
                      no match
                      <button
                        className="btn btn-sm btn-primary"
                        style={{ marginLeft: 8, padding: "1px 8px", fontSize: 10 }}
                        onClick={() => {
                          const firstProj = projects[0];
                          if (firstProj && detectedName) {
                            // Pre-fill mapping — user still needs to select the right project
                            const el = document.querySelector<HTMLInputElement>("[data-mapping-name]");
                            if (el) { el.value = detectedName; el.focus(); }
                          }
                        }}
                      >
                        Add mapping
                      </button>
                    </span>
                  ) : (
                    <span style={{ color: "var(--text-tertiary)" }}>—</span>
                  )}
                </div>
              </>
            )}
          </>
        ) : (
          <span style={{ color: "var(--text-tertiary)" }}>Detecting...</span>
        )}
      </div>

      {/* Enable toggle */}
      <div className="settings-row">
        <span className="settings-label">Enable auto-tracking</span>
        <button
          className={`toggle-switch ${config.enabled ? "on" : ""}`}
          onClick={() => update({ enabled: !config.enabled })}
        />
      </div>

      {config.enabled && navigator.platform?.includes("Mac") && (
        <div style={{
          margin: "8px 0",
          padding: "8px 10px",
          borderRadius: 6,
          background: "color-mix(in srgb, var(--accent) 8%, transparent)",
          fontSize: 11,
          lineHeight: 1.5,
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}>
          <span style={{ flex: 1 }}>
            PaperHours needs <strong>Screen Recording</strong> permission to read window titles. No screen content is recorded.
          </span>
          <button
            className="btn btn-sm"
            style={{ fontSize: 10, padding: "2px 8px", whiteSpace: "nowrap" }}
            onClick={() => invoke("open_screen_recording_settings").catch(() => {})}
          >
            Grant access
          </button>
        </div>
      )}

      {/* Poll interval */}
      <div className="settings-row">
        <span className="settings-label">Check interval</span>
        <select
          className="field-input"
          value={config.intervalSeconds}
          onChange={(e) => update({ intervalSeconds: Number(e.target.value) })}
          style={{ width: 120 }}
        >
          <option value={10}>10 sec</option>
          <option value={15}>15 sec</option>
          <option value={30}>30 sec</option>
          <option value={60}>1 min</option>
        </select>
      </div>

      {/* Tracked apps */}
      <div style={{ marginTop: 16 }}>
        <span className="settings-label" style={{ display: "block", marginBottom: 6 }}>Tracked apps</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
          {config.trackedApps.map((app) => (
            <span
              key={app}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "2px 8px",
                borderRadius: 12,
                fontSize: 11,
                background: isTrackedApp && liveWindow?.app.toLowerCase().includes(app.toLowerCase())
                  ? "color-mix(in srgb, var(--success) 15%, transparent)"
                  : "var(--control-bg)",
                color: "var(--text-primary)",
              }}
            >
              {app}
              <button
                onClick={() => update({ trackedApps: config.trackedApps.filter((a) => a !== app) })}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-tertiary)", fontSize: 13, padding: 0, lineHeight: 1 }}
              >
                &times;
              </button>
            </span>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="field-input"
            placeholder="Add app..."
            value={newApp}
            onChange={(e) => setNewApp(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && newApp.trim()) {
                update({ trackedApps: [...config.trackedApps, newApp.trim()] });
                setNewApp("");
              }
            }}
            style={{ flex: 1, fontSize: 12 }}
          />
          <button
            className="btn btn-sm btn-primary"
            onClick={() => {
              if (newApp.trim()) {
                update({ trackedApps: [...config.trackedApps, newApp.trim()] });
                setNewApp("");
              }
            }}
          >
            Add
          </button>
        </div>
      </div>

      {/* Project mappings */}
      <div style={{ marginTop: 16 }}>
        <span className="settings-label" style={{ display: "block", marginBottom: 6 }}>Project mappings</span>
        <p className="settings-hint" style={{ marginBottom: 8 }}>
          Map IDE folder names to PaperHours projects. If the names match, no mapping needed.
        </p>

        {Object.entries(config.projectMappings).length === 0 && (
          <div style={{ color: "var(--text-tertiary)", fontSize: 11, padding: "4px 0", marginBottom: 4 }}>
            No mappings yet. Projects with matching names are auto-linked.
          </div>
        )}

        {Object.entries(config.projectMappings).map(([detected, projId]) => {
          const proj = projects.find((p) => p.id === projId);
          const isActive = detectedName?.toLowerCase() === detected;
          return (
            <div key={detected} style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 4,
              fontSize: 12,
              padding: "3px 6px",
              borderRadius: 6,
              background: isActive ? "color-mix(in srgb, var(--success) 10%, transparent)" : "transparent",
            }}>
              {isActive && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--success)", flexShrink: 0 }} />}
              <code style={{ background: "var(--control-bg)", padding: "2px 6px", borderRadius: 4 }}>{detected}</code>
              <span style={{ color: "var(--text-tertiary)" }}>&rarr;</span>
              <span style={{ flex: 1 }}>
                {proj ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: proj.colorHex, display: "inline-block" }} />
                    {proj.name}
                  </span>
                ) : (
                  <span style={{ color: "var(--text-tertiary)" }}>Deleted project</span>
                )}
              </span>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => removeMapping(detected)}
                style={{ padding: "1px 6px", fontSize: 11 }}
              >
                &times;
              </button>
            </div>
          );
        })}

        <NewMappingRow projects={projects} onAdd={addMapping} detectedName={detectedName} />
      </div>

      {/* Reset */}
      <div style={{ marginTop: 20, paddingTop: 12, borderTop: "1px solid var(--border-light)" }}>
        <button
          className="btn btn-sm btn-danger"
          onClick={() => {
            resetAutoTrackConfig();
            clearDailyLog();
            setConfig(loadAutoTrackConfig());
          }}
        >
          Reset all auto-track settings
        </button>
      </div>
    </section>
  );
}

function NewMappingRow({ projects, onAdd, detectedName }: { projects: Project[]; onAdd: (name: string, projId: string) => void; detectedName: string | null }) {
  const [name, setName] = useState("");
  const [projId, setProjId] = useState("");

  return (
    <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
      <input
        className="field-input"
        data-mapping-name
        placeholder="folder-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ flex: 1, fontSize: 12 }}
      />
      <select
        className="field-input"
        value={projId}
        onChange={(e) => setProjId(e.target.value)}
        style={{ flex: 1, fontSize: 12 }}
      >
        <option value="">Select project...</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <button
        className="btn btn-sm btn-primary"
        onClick={() => {
          if (name.trim() && projId) {
            onAdd(name.trim(), projId);
            setName("");
            setProjId("");
          }
        }}
      >
        Map
      </button>
      {detectedName && !name && (
        <button
          className="btn btn-sm"
          style={{ fontSize: 10, whiteSpace: "nowrap" }}
          onClick={() => setName(detectedName)}
          title={`Use "${detectedName}" from current window`}
        >
          Use current
        </button>
      )}
    </div>
  );
}
