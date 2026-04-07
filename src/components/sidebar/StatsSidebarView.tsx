import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { Project, Timesheet, TimeEntry } from "../../types/models";
import {
  getAllTimesheets,
  getAllProjects,
  getTimesheetEntries,
} from "../../services/database";
import { formatHours } from "../../services/formatHours";

export interface StatsFilters {
  year: number;
  month: number | null;
  projectId: string | null;
  dateFrom: string | null;
  dateTo: string | null;
}

interface Props {
  filters: StatsFilters;
  onFiltersChange: (f: StatsFilters) => void;
  refreshTrigger: number;
}

interface ProjectStat {
  id: string | null;
  name: string;
  colorHex: string;
  hours: number;
  timesheetCount: number;
}

export default function StatsSidebarView({
  filters,
  onFiltersChange,
  refreshTrigger,
}: Props) {
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [allEntries, setAllEntries] = useState<TimeEntry[]>([]);

  const load = useCallback(async () => {
    const [ts, projs] = await Promise.all([
      getAllTimesheets(),
      getAllProjects(),
    ]);
    setTimesheets(ts);
    setProjects(projs);
    const entries: TimeEntry[] = [];
    for (const t of ts) {
      entries.push(...(await getTimesheetEntries(t.id)));
    }
    setAllEntries(entries);
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTrigger]);

  // Available years
  const years = useMemo(() => {
    const y = [
      ...new Set(allEntries.map((e) => new Date(e.date).getFullYear())),
    ].sort((a, b) => b - a);
    if (!y.includes(filters.year)) y.unshift(filters.year);
    return y;
  }, [allEntries, filters.year]);

  // Project stats for selected year
  const projectStats = useMemo(() => {
    const yearEntries = allEntries.filter(
      (e) => new Date(e.date).getFullYear() === filters.year
    );

    const map = new Map<string | null, ProjectStat>();

    for (const e of yearEntries) {
      const ts = timesheets.find((t) => t.id === e.timesheetId);
      const pid = ts?.projectId ?? null;
      if (!map.has(pid)) {
        const proj = pid ? projects.find((p) => p.id === pid) : null;
        map.set(pid, {
          id: pid,
          name: proj?.name ?? "Unassigned",
          colorHex: proj?.colorHex ?? "var(--text-tertiary)",
          hours: 0,
          timesheetCount: 0,
        });
      }
      const stat = map.get(pid)!;
      stat.hours += e.hours;
    }

    // Count timesheets per project
    for (const ts of timesheets) {
      const pid = ts.projectId ?? null;
      if (map.has(pid)) {
        map.get(pid)!.timesheetCount++;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.hours - a.hours);
  }, [allEntries, timesheets, projects, filters.year]);

  const totalHours = projectStats.reduce((s, p) => s + p.hours, 0);

  // Goals
  const [weeklyGoal, setWeeklyGoal] = useState(() => parseFloat(localStorage.getItem("weeklyGoal") ?? "0"));
  const [monthlyGoal, setMonthlyGoal] = useState(() => parseFloat(localStorage.getItem("monthlyGoal") ?? "0"));
  const [editingGoal, setEditingGoal] = useState<"weekly" | "monthly" | null>(null);
  const goalInputRef = useRef<HTMLInputElement>(null);

  function saveGoal(type: "weekly" | "monthly", val: number) {
    if (type === "weekly") { setWeeklyGoal(val); localStorage.setItem("weeklyGoal", String(val)); }
    else { setMonthlyGoal(val); localStorage.setItem("monthlyGoal", String(val)); }
    setEditingGoal(null);
  }

  // Current week/month hours
  const now = new Date();
  const currentWeekHours = useMemo(() => {
    const today = new Date();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 7);
    return allEntries
      .filter((e) => { const d = new Date(e.date); return d >= monday && d < sunday; })
      .reduce((s, e) => s + e.hours, 0);
  }, [allEntries]);

  const currentMonthHours = useMemo(() => {
    return allEntries
      .filter((e) => { const d = new Date(e.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
      .reduce((s, e) => s + e.hours, 0);
  }, [allEntries]);

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  // Monthly summary for quick picks
  const monthlyHours = useMemo(() => {
    const yearEntries = allEntries.filter(
      (e) => new Date(e.date).getFullYear() === filters.year
    );
    return Array.from({ length: 12 }, (_, i) =>
      yearEntries
        .filter((e) => new Date(e.date).getMonth() === i)
        .reduce((s, e) => s + e.hours, 0)
    );
  }, [allEntries, filters.year]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* Year picker */}
      <div className="sidebar-header" style={{ borderBottom: "none", paddingBottom: 0 }}>
        <select
          className="field-select"
          style={{ width: "100%", fontSize: 13, fontWeight: 600 }}
          value={filters.year}
          onChange={(e) =>
            onFiltersChange({ ...filters, year: +e.target.value, month: null })
          }
        >
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Custom date range */}
        <div style={{ padding: "8px 12px" }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 4 }}>Date Range</div>
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <input
              type="date"
              className="field-input"
              style={{ flex: 1, fontSize: 11 }}
              value={filters.dateFrom ?? ""}
              onChange={(e) => onFiltersChange({ ...filters, dateFrom: e.target.value || null })}
            />
            <span style={{ fontSize: 10, color: "var(--text-tertiary)" }}>to</span>
            <input
              type="date"
              className="field-input"
              style={{ flex: 1, fontSize: 11 }}
              value={filters.dateTo ?? ""}
              onChange={(e) => onFiltersChange({ ...filters, dateTo: e.target.value || null })}
            />
          </div>
          {(filters.dateFrom || filters.dateTo) && (
            <button
              className="pm-add-btn"
              style={{ width: "100%", marginTop: 4, fontSize: 10 }}
              onClick={() => onFiltersChange({ ...filters, dateFrom: null, dateTo: null })}
            >
              Clear range
            </button>
          )}
        </div>

        {/* Total */}
        <div className="stats-sidebar-total">
          <div className="stats-sidebar-total-value">{formatHours(totalHours)}h</div>
          <div className="stats-sidebar-total-label">total in {filters.year}</div>
        </div>

        {/* Goals */}
        {(weeklyGoal > 0 || monthlyGoal > 0) && (
          <div className="sidebar-projects" style={{ paddingBottom: 4 }}>
            <div className="sidebar-projects-header">
              <span className="sidebar-projects-title">Goals</span>
              <button className="sidebar-projects-manage" onClick={() => setEditingGoal("weekly")} title="Edit goals">&hellip;</button>
            </div>
            <div style={{ padding: "0 12px 8px" }}>
              {weeklyGoal > 0 && (
                <div className="goal-item">
                  <div className="goal-label">
                    <span>This week</span>
                    <span>{formatHours(currentWeekHours)} / {formatHours(weeklyGoal)}h</span>
                  </div>
                  <div className="goal-bar">
                    <div className="goal-bar-fill" style={{ width: `${Math.min(100, (currentWeekHours / weeklyGoal) * 100)}%`, background: currentWeekHours >= weeklyGoal ? "var(--success)" : "var(--accent)" }} />
                  </div>
                </div>
              )}
              {monthlyGoal > 0 && (
                <div className="goal-item">
                  <div className="goal-label">
                    <span>This month</span>
                    <span>{formatHours(currentMonthHours)} / {formatHours(monthlyGoal)}h</span>
                  </div>
                  <div className="goal-bar">
                    <div className="goal-bar-fill" style={{ width: `${Math.min(100, (currentMonthHours / monthlyGoal) * 100)}%`, background: currentMonthHours >= monthlyGoal ? "var(--success)" : "var(--accent)" }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Goal editor */}
        {editingGoal && (
          <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border-light)" }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 6 }}>Set Goals</div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }}>
              <span style={{ fontSize: 11, width: 50 }}>Weekly</span>
              <input ref={goalInputRef} className="field-input" type="number" min="0" step="1" value={weeklyGoal || ""} onChange={(e) => setWeeklyGoal(parseFloat(e.target.value) || 0)} style={{ flex: 1, fontSize: 12 }} placeholder="0" />
              <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>h</span>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 11, width: 50 }}>Monthly</span>
              <input className="field-input" type="number" min="0" step="1" value={monthlyGoal || ""} onChange={(e) => setMonthlyGoal(parseFloat(e.target.value) || 0)} style={{ flex: 1, fontSize: 12 }} placeholder="0" />
              <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>h</span>
            </div>
            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
              <button className="btn btn-sm btn-primary" onClick={() => { saveGoal("weekly", weeklyGoal); saveGoal("monthly", monthlyGoal); }}>Save</button>
              <button className="btn btn-sm" onClick={() => setEditingGoal(null)}>Cancel</button>
            </div>
          </div>
        )}

        {!weeklyGoal && !monthlyGoal && !editingGoal && (
          <div style={{ padding: "4px 12px 8px" }}>
            <button className="pm-add-btn" style={{ width: "100%" }} onClick={() => setEditingGoal("weekly")}>+ Set Goals</button>
          </div>
        )}

        {/* Months */}
        <div className="sidebar-projects">
          <div className="sidebar-projects-header">
            <span className="sidebar-projects-title">Months</span>
          </div>
          <div className="sidebar-projects-list">
            <div
              className={`sidebar-project-item ${filters.month === null ? "active" : ""}`}
              onClick={() => onFiltersChange({ ...filters, month: null })}
            >
              <span className="sidebar-project-label">All Months</span>
              <span className="sidebar-project-count">{formatHours(totalHours)}h</span>
            </div>
            {months.map((m, i) => {
              const h = monthlyHours[i];
              if (h === 0) return null;
              return (
                <div
                  key={i}
                  className={`sidebar-project-item ${filters.month === i ? "active" : ""}`}
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      month: filters.month === i ? null : i,
                    })
                  }
                >
                  <span className="sidebar-project-label">{m}</span>
                  <span className="sidebar-project-count">{formatHours(h)}h</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Projects */}
        <div className="sidebar-projects">
          <div className="sidebar-projects-header">
            <span className="sidebar-projects-title">Projects</span>
          </div>
          <div className="sidebar-projects-list">
            <div
              className={`sidebar-project-item ${filters.projectId === null ? "active" : ""}`}
              onClick={() => onFiltersChange({ ...filters, projectId: null })}
            >
              <span className="sidebar-project-label">All Projects</span>
            </div>
            {projectStats.map((ps) => (
              <div
                key={ps.id ?? "unassigned"}
                className={`sidebar-project-item ${filters.projectId === (ps.id ?? "unassigned") ? "active" : ""}`}
                onClick={() =>
                  onFiltersChange({
                    ...filters,
                    projectId:
                      filters.projectId === (ps.id ?? "unassigned")
                        ? null
                        : (ps.id ?? "unassigned"),
                  })
                }
              >
                <span
                  className="sidebar-project-icon"
                  style={{ color: ps.colorHex }}
                >
                  {ps.id ? "\u25CF" : "\u25CB"}
                </span>
                <span className="sidebar-project-label">{ps.name}</span>
                <span className="sidebar-project-count">{formatHours(ps.hours)}h</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
