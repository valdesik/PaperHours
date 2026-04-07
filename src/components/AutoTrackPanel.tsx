import { useState, useEffect } from "react";
import type { Project, Timesheet } from "../types/models";
import type { DailyLog } from "../hooks/useAutoTrack";
import { clearDailyLog } from "../hooks/useAutoTrack";
import { getAllProjects, getAllTimesheets, getTimesheetEntries, createTimesheet, createTimeEntry, updateTimeEntry } from "../services/database";

interface Props {
  dailyLog: DailyLog;
  onLogCleared: () => void;
  onEntryCreated: () => void;
  onProjectLogged: (projectId: string) => void;
}

function formatSec(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function roundToQuarter(sec: number): number {
  const hours = sec / 3600;
  let rounded = Math.round(hours * 4) / 4;
  if (rounded < 0.25 && sec > 60) rounded = 0.25;
  return rounded;
}

export default function AutoTrackPanel({ dailyLog, onLogCleared, onEntryCreated, onProjectLogged }: Props) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);

  useEffect(() => {
    Promise.all([getAllProjects(), getAllTimesheets()]).then(([p, t]) => {
      setProjects(p);
      setTimesheets(t);
    }).catch(() => {});
  }, []);

  const entries = Object.entries(dailyLog.projects)
    .filter(([, sec]) => sec >= 60)
    .sort(([, a], [, b]) => b - a);

  if (entries.length === 0) return null;

  const totalSec = entries.reduce((s, [, sec]) => s + sec, 0);

  async function handleAddEntry(projectId: string, seconds: number) {
    let ts = timesheets.find((t) => t.projectId === projectId && t.status === "draft");
    if (!ts) {
      const lastPerson = localStorage.getItem("lastPersonName") ?? "";
      const lastPosition = localStorage.getItem("lastPosition") ?? "";
      ts = await createTimesheet({
        personName: lastPerson,
        position: lastPosition,
        projectId,
      });
      setTimesheets((prev) => [...prev, ts!]);
    }

    const hours = roundToQuarter(seconds);
    const proj = projects.find((p) => p.id === projectId);
    const today = new Date().toISOString().slice(0, 10);

    // Find existing auto-track entry for this project today (timer entry from today)
    const tsEntries = await getTimesheetEntries(ts.id);
    const existing = tsEntries.find(
      (e) => e.isTimerEntry && e.date.startsWith(today)
    );

    if (existing) {
      await updateTimeEntry(existing.id, { hours: existing.hours + hours });
    } else {
      await createTimeEntry({
        timesheetId: ts.id,
        date: new Date().toISOString(),
        descriptionText: `Auto-tracked: ${proj?.name ?? "project"}`,
        hours,
        isTimerEntry: true,
      });
    }
    onProjectLogged(projectId);
    onEntryCreated();
  }

  return (
    <div className="dash-panel">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <h4 className="dash-panel-title" style={{ margin: 0 }}>Auto-tracked today</h4>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--accent)" }}>{formatSec(totalSec)}</span>
          <button
            className="btn btn-sm"
            onClick={() => { clearDailyLog(); onLogCleared(); }}
            style={{ fontSize: 10, padding: "1px 6px" }}
            title="Clear today's log"
          >
            Clear
          </button>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {entries.map(([projectId, sec]) => {
          const proj = projects.find((p) => p.id === projectId);
          const hours = roundToQuarter(sec);
          return (
            <div key={projectId} style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 8px",
              borderRadius: 6,
              background: "var(--control-bg)",
              fontSize: 12,
            }}>
              {proj && (
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: proj.colorHex, flexShrink: 0 }} />
              )}
              <span style={{ flex: 1, fontWeight: 500 }}>{proj?.name ?? "Unknown"}</span>
              <span style={{ color: "var(--text-secondary)", minWidth: 50, textAlign: "right" }}>
                {formatSec(sec)}
              </span>
              <span style={{ color: "var(--text-tertiary)", fontSize: 10, minWidth: 35, textAlign: "right" }}>
                {hours}h
              </span>
              <button
                className="btn btn-sm btn-primary"
                style={{ fontSize: 10, padding: "1px 8px" }}
                onClick={() => handleAddEntry(projectId, sec)}
              >
                Add entry
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
