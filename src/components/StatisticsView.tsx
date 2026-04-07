import { useState, useEffect, useCallback, useMemo } from "react";
import type { Project, Timesheet, TimeEntry } from "../types/models";
import {
  getAllTimesheets,
  getAllProjects,
  getAllEntries,
} from "../services/database";
import { formatHours } from "../services/formatHours";
import ComparisonView from "./ComparisonView";
import type { StatsFilters } from "./sidebar/StatsSidebarView";

type ViewMode = "monthly" | "weekly" | "daily" | "compare";

interface DailyActivity {
  date: string;
  activities: string[];
  hours: number;
  entryCount: number;
  timesheetNames: string[];
}

interface Props {
  filters: StatsFilters;
  onFiltersChange: (f: StatsFilters) => void;
}

export default function StatisticsView({ filters, onFiltersChange }: Props) {
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [allEntries, setAllEntries] = useState<TimeEntry[]>([]);
  const [entryTimesheetMap, setEntryTimesheetMap] = useState<Map<string, string>>(new Map());
  const [viewMode, setViewMode] = useState<ViewMode>("monthly");
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"date" | "hours">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [compareMonth, setCompareMonth] = useState<number | null>(null);

  const { year: selectedYear, month: selectedMonth, projectId: selectedProject, dateFrom, dateTo } = filters;

  const load = useCallback(async () => {
    const [ts, projs] = await Promise.all([getAllTimesheets(), getAllProjects()]);
    setTimesheets(ts);
    setProjects(projs);
    const allEnts = await getAllEntries();
    const tsMap = new Map<string, string>();
    for (const e of allEnts) {
      const t = ts.find(t => t.id === e.timesheetId);
      if (t) tsMap.set(e.id, t.personName || t.fileName || "Untitled");
    }
    setAllEntries(allEnts);
    setEntryTimesheetMap(tsMap);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Filter
  const filteredTimesheetIds = useMemo(() =>
    new Set(
      timesheets
        .filter((ts) => {
          if (!selectedProject) return true;
          if (selectedProject === "unassigned") return ts.projectId === null;
          return ts.projectId === selectedProject;
        })
        .map((ts) => ts.id)
    ),
    [timesheets, selectedProject]
  );

  const filteredEntries = useMemo(() =>
    allEntries.filter((e) => {
      const d = new Date(e.date);
      if (!filteredTimesheetIds.has(e.timesheetId)) return false;
      // Custom date range takes priority
      if (dateFrom || dateTo) {
        const dateStr = d.toISOString().split("T")[0];
        if (dateFrom && dateStr < dateFrom) return false;
        if (dateTo && dateStr > dateTo) return false;
        return true;
      }
      return d.getFullYear() === selectedYear
        && (selectedMonth === null || d.getMonth() === selectedMonth);
    }),
    [allEntries, selectedYear, selectedMonth, filteredTimesheetIds, dateFrom, dateTo]
  );

  const totalHours = filteredEntries.reduce((s, e) => s + e.hours, 0);
  const totalEntries = filteredEntries.length;
  const workDays = new Set(filteredEntries.map((e) => new Date(e.date).toDateString())).size;
  const avgHoursPerDay = workDays > 0 ? totalHours / workDays : 0;

  // Monthly (always full year)
  const yearEntries = useMemo(() =>
    allEntries.filter((e) => {
      const d = new Date(e.date);
      return d.getFullYear() === selectedYear && filteredTimesheetIds.has(e.timesheetId);
    }),
    [allEntries, selectedYear, filteredTimesheetIds]
  );

  const monthlyHours = useMemo(() =>
    Array.from({ length: 12 }, (_, i) =>
      yearEntries.filter((e) => new Date(e.date).getMonth() === i).reduce((s, e) => s + e.hours, 0)
    ),
    [yearEntries]
  );
  const maxMonthly = Math.max(...monthlyHours, 1);

  // Stacked monthly: per-month per-project breakdown
  const monthlyStacked = useMemo(() => {
    return Array.from({ length: 12 }, (_, monthIdx) => {
      const monthEnts = yearEntries.filter((e) => new Date(e.date).getMonth() === monthIdx);
      const projMap = new Map<string | null, number>();
      for (const e of monthEnts) {
        const ts = timesheets.find((t) => t.id === e.timesheetId);
        const pid = ts?.projectId ?? null;
        projMap.set(pid, (projMap.get(pid) ?? 0) + e.hours);
      }
      const segments = Array.from(projMap.entries())
        .map(([pid, hours]) => ({
          projectId: pid,
          color: pid ? projects.find((p) => p.id === pid)?.colorHex ?? "var(--control-bg)" : "var(--text-tertiary)",
          hours,
          name: pid ? projects.find((p) => p.id === pid)?.name ?? "" : "Unassigned",
        }))
        .sort((a, b) => b.hours - a.hours);
      return { total: monthEnts.reduce((s, e) => s + e.hours, 0), segments };
    });
  }, [yearEntries, timesheets, projects]);

  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const fullMonths = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  // Weekly
  const weeklyHours = useMemo(() => {
    const weeks = new Map<string, number>();
    for (const e of filteredEntries) {
      const d = new Date(e.date);
      const ws = new Date(d);
      ws.setDate(d.getDate() - d.getDay() + 1);
      const key = ws.toISOString().split("T")[0];
      weeks.set(key, (weeks.get(key) ?? 0) + e.hours);
    }
    return Array.from(weeks.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([week, hours]) => ({ week, hours }));
  }, [filteredEntries]);
  const maxWeekly = Math.max(...weeklyHours.map((w) => w.hours), 1);

  // Daily
  const dailyActivities = useMemo(() => {
    const map = new Map<string, DailyActivity>();
    for (const e of filteredEntries) {
      const dateKey = new Date(e.date).toISOString().split("T")[0];
      const ex = map.get(dateKey) || { date: dateKey, activities: [], hours: 0, entryCount: 0, timesheetNames: [] };
      if (e.descriptionText) ex.activities.push(e.descriptionText);
      ex.hours += e.hours;
      ex.entryCount++;
      const tsName = entryTimesheetMap.get(e.id);
      if (tsName && !ex.timesheetNames.includes(tsName)) ex.timesheetNames.push(tsName);
      map.set(dateKey, ex);
    }
    const arr = Array.from(map.values());
    arr.sort((a, b) => sortBy === "date"
      ? (sortDir === "desc" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))
      : (sortDir === "desc" ? b.hours - a.hours : a.hours - b.hours));
    return arr;
  }, [filteredEntries, entryTimesheetMap, sortBy, sortDir]);

  // Project breakdown
  const projectBreakdown = useMemo(() => {
    const map = new Map<string | null, number>();
    for (const e of filteredEntries) {
      const ts = timesheets.find((t) => t.id === e.timesheetId);
      const pid = ts?.projectId ?? null;
      map.set(pid, (map.get(pid) ?? 0) + e.hours);
    }
    return Array.from(map.entries())
      .map(([pid, hours]) => ({
        project: pid ? projects.find((p) => p.id === pid) : null,
        hours,
        percentage: totalHours > 0 ? (hours / totalHours) * 100 : 0,
      }))
      .sort((a, b) => b.hours - a.hours);
  }, [filteredEntries, timesheets, projects, totalHours]);

  // Period comparison
  const compareData = useMemo(() => {
    if (selectedMonth === null || compareMonth === null) return null;
    const getMonthData = (m: number) => {
      const ents = yearEntries.filter((e) => new Date(e.date).getMonth() === m);
      const hrs = ents.reduce((s, e) => s + e.hours, 0);
      const days = new Set(ents.map((e) => new Date(e.date).toDateString())).size;
      return { hours: hrs, entries: ents.length, days, avg: days > 0 ? hrs / days : 0 };
    };
    const a = getMonthData(selectedMonth);
    const b = getMonthData(compareMonth);
    const change = a.hours > 0 ? ((b.hours - a.hours) / a.hours) * 100 : 0;
    return { a, b, change };
  }, [yearEntries, selectedMonth, compareMonth]);

  function toggleSort(key: "date" | "hours") {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(key); setSortDir("desc"); }
  }

  function formatWeekLabel(weekStr: string) {
    const d = new Date(weekStr);
    const end = new Date(d); end.setDate(d.getDate() + 6);
    const fmt = (dt: Date) => `${dt.getDate()} ${months[dt.getMonth()]}`;
    return `${fmt(d)} - ${fmt(end)}`;
  }

  // Active filter label
  const filterLabel = [
    selectedMonth !== null ? fullMonths[selectedMonth] : null,
    selectedProject ? (selectedProject === "unassigned" ? "Unassigned" : projects.find(p => p.id === selectedProject)?.name) : null,
  ].filter(Boolean).join(" / ");

  return (
    <div className="stats-container">
      {/* Toolbar: view mode + active filter */}
      <div className="stats-filters">
        <span style={{ fontSize: 15, fontWeight: 600 }}>
          {selectedYear}
          {filterLabel && <span style={{ fontWeight: 400, color: "var(--text-secondary)", marginLeft: 8 }}>{filterLabel}</span>}
        </span>
        <div style={{ flex: 1 }} />
        <div className="segmented">
          {(["monthly", "weekly", "daily", "compare"] as ViewMode[]).map((v) => (
            <button key={v} className={`segmented-option ${viewMode === v ? "active" : ""}`} onClick={() => setViewMode(v)}>
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="stats-cards">
        <div className="stat-card stat-card-blue">
          <div className="stat-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.5"/><path d="M10 5.5V10.5L13 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div className="value">{formatHours(totalHours)}</div>
          <div className="label">Total Hours</div>
        </div>
        <div className="stat-card stat-card-green">
          <div className="stat-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="2" y="4" width="16" height="13" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M6 8h8M6 11h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
          </div>
          <div className="value">{totalEntries}</div>
          <div className="label">Entries</div>
        </div>
        <div className="stat-card stat-card-orange">
          <div className="stat-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M3 7h14M7 3v4M13 3v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
          </div>
          <div className="value">{workDays}</div>
          <div className="label">Work Days</div>
        </div>
        <div className="stat-card stat-card-purple">
          <div className="stat-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 14l4-5 3 3 4-6 3 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div className="value">{formatHours(avgHoursPerDay)}</div>
          <div className="label">Avg Hours/Day</div>
        </div>
      </div>

      {/* Project Breakdown */}
      {projectBreakdown.length > 1 && (
        <div style={{ marginBottom: 24 }}>
          <h4 className="stats-section-title">By Project</h4>
          <div className="donut-breakdown-layout">
            {/* Donut Chart */}
            <div className="donut-chart-wrapper">
              <svg className="donut-chart" viewBox="0 0 140 140">
                <circle className="donut-track" cx="70" cy="70" r="54" />
                {(() => {
                  const radius = 54;
                  const circumference = 2 * Math.PI * radius;
                  let cumulativeOffset = 0;
                  return projectBreakdown.map((pb, i) => {
                    const segmentLength = (pb.percentage / 100) * circumference;
                    const gap = projectBreakdown.length > 1 ? 3 : 0;
                    const adjustedLength = Math.max(0, segmentLength - gap);
                    const offset = circumference - cumulativeOffset;
                    cumulativeOffset += segmentLength;
                    return (
                      <circle
                        key={i}
                        className="donut-segment"
                        cx="70"
                        cy="70"
                        r={radius}
                        stroke={pb.project?.colorHex ?? "var(--text-tertiary)"}
                        strokeDasharray={`${adjustedLength} ${circumference - adjustedLength}`}
                        strokeDashoffset={offset}
                        style={{ cursor: pb.project ? "pointer" : "default" }}
                        onClick={() => {
                          if (pb.project) {
                            onFiltersChange({
                              ...filters,
                              projectId: selectedProject === pb.project.id ? null : pb.project.id,
                            });
                          }
                        }}
                      />
                    );
                  });
                })()}
                <text x="70" y="66" className="donut-center-value">{formatHours(totalHours)}</text>
                <text x="70" y="82" className="donut-center-label">hours</text>
              </svg>
            </div>

            {/* Bars / Legend */}
            <div className="donut-breakdown-bars">
              <div className="project-breakdown">
                {projectBreakdown.map((pb, i) => (
                  <div
                    key={i}
                    className="project-breakdown-item"
                    onClick={() => {
                      if (pb.project) {
                        onFiltersChange({
                          ...filters,
                          projectId: selectedProject === pb.project.id ? null : pb.project.id,
                        });
                      }
                    }}
                    style={{ cursor: pb.project ? "pointer" : "default" }}
                  >
                    <div className="project-breakdown-bar" style={{ width: `${pb.percentage}%`, background: pb.project?.colorHex ?? "var(--text-tertiary)" }} />
                    <div className="project-breakdown-info">
                      <span className="project-breakdown-name">
                        {pb.project ? (
                          <>
                            <span className="project-dot" style={{ background: pb.project.colorHex }} />
                            {pb.project.name}
                          </>
                        ) : "Unassigned"}
                      </span>
                      <span className="project-breakdown-hours">{formatHours(pb.hours)}h ({pb.percentage.toFixed(0)}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Chart */}
      {viewMode === "monthly" && (
        <>
          <h4 className="stats-section-title">
            Monthly Breakdown
            {selectedMonth !== null && (
              <button className="btn btn-sm" style={{ marginLeft: 8, fontWeight: 400 }} onClick={() => onFiltersChange({ ...filters, month: null })}>
                Clear filter
              </button>
            )}
          </h4>
          <div className="monthly-chart">
            {monthlyStacked.map((m, i) => (
              <div
                key={i}
                className={`chart-bar-wrapper ${selectedMonth === i ? "chart-bar-selected" : ""}`}
                onClick={() => onFiltersChange({ ...filters, month: selectedMonth === i ? null : i })}
                style={{ cursor: "pointer", opacity: selectedMonth !== null && selectedMonth !== i ? 0.35 : 1 }}
                title={`${fullMonths[i]}: ${formatHours(m.total)} hours`}
              >
                {m.total > 0 && <span className="chart-value">{formatHours(m.total)}</span>}
                <div className="chart-bar chart-bar-stacked" style={{ height: `${(m.total / maxMonthly) * 100}%` }}>
                  {m.segments.map((seg, si) => (
                    <div
                      key={si}
                      className="chart-bar-segment"
                      style={{
                        height: m.total > 0 ? `${(seg.hours / m.total) * 100}%` : "0%",
                        background: seg.color,
                      }}
                      title={`${seg.name}: ${formatHours(seg.hours)}h`}
                    />
                  ))}
                </div>
                <span className="chart-label">{months[i]}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Period Comparison */}
      {viewMode === "monthly" && selectedMonth !== null && (
        <div className="period-cmp">
          <div className="period-cmp-header">
            <span className="period-cmp-label">Compare {fullMonths[selectedMonth]} with:</span>
            <select
              className="field-input"
              style={{ width: 140, fontSize: 12 }}
              value={compareMonth ?? ""}
              onChange={(e) => setCompareMonth(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Select month...</option>
              {Array.from({ length: 12 }, (_, i) => i)
                .filter((i) => i !== selectedMonth)
                .map((i) => (
                  <option key={i} value={i}>{fullMonths[i]}</option>
                ))}
            </select>
          </div>
          {compareData && (
            <div className="period-cmp-grid">
              <div className="period-cmp-col">
                <div className="period-cmp-month">{fullMonths[selectedMonth]}</div>
                <div className="period-cmp-val">{formatHours(compareData.a.hours)}h</div>
                <div className="period-cmp-sub">{compareData.a.entries} entries &middot; {compareData.a.days} days &middot; {formatHours(compareData.a.avg)}h/day</div>
              </div>
              <div className="period-cmp-vs">
                <span className={`period-cmp-change ${compareData.change > 0 ? "positive" : compareData.change < 0 ? "negative" : ""}`}>
                  {compareData.change > 0 ? "+" : ""}{compareData.change.toFixed(0)}%
                </span>
              </div>
              <div className="period-cmp-col">
                <div className="period-cmp-month">{fullMonths[compareMonth!]}</div>
                <div className="period-cmp-val">{formatHours(compareData.b.hours)}h</div>
                <div className="period-cmp-sub">{compareData.b.entries} entries &middot; {compareData.b.days} days &middot; {formatHours(compareData.b.avg)}h/day</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Weekly Chart */}
      {viewMode === "weekly" && (
        <>
          <h4 className="stats-section-title">Weekly Breakdown</h4>
          {weeklyHours.length > 0 ? (
            <div className="monthly-chart" style={{ height: 180 }}>
              {weeklyHours.map((w, i) => (
                <div key={i} className="chart-bar-wrapper" title={`${formatWeekLabel(w.week)}: ${formatHours(w.hours)} hours`}>
                  {w.hours > 0 && <span className="chart-value">{formatHours(w.hours)}</span>}
                  <div className="chart-bar" style={{ height: `${(w.hours / maxWeekly) * 100}%` }} />
                  <span className="chart-label" style={{ fontSize: 8 }}>W{i + 1}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: 30, color: "var(--text-secondary)" }}>No data</div>
          )}
        </>
      )}

      {viewMode === "compare" && <ComparisonView />}

      {/* Daily Activity Table */}
      {viewMode !== "compare" && (<>
      <h4 className="stats-section-title">Daily Activity ({dailyActivities.length} days)</h4>
      <table className="entry-table stats-table">
        <thead>
          <tr>
            <th style={{ width: 24 }}></th>
            <th style={{ width: 110, whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => toggleSort("date")}>
              Date {sortBy === "date" && <span className="sort-indicator">{sortDir === "asc" ? "\u25B2" : "\u25BC"}</span>}
            </th>
            <th>Activities</th>
            <th style={{ width: 60 }}>Entries</th>
            <th style={{ width: 80, textAlign: "right", cursor: "pointer" }} onClick={() => toggleSort("hours")}>
              Hours {sortBy === "hours" && <span className="sort-indicator">{sortDir === "asc" ? "\u25B2" : "\u25BC"}</span>}
            </th>
          </tr>
        </thead>
        <tbody>
          {dailyActivities.map((da) => {
            const isExpanded = expandedDate === da.date;
            const weekday = new Date(da.date).toLocaleDateString("en", { weekday: "short" });
            return (
              <tr key={da.date} className={isExpanded ? "selected" : ""} onClick={() => setExpandedDate(isExpanded ? null : da.date)} style={{ cursor: "pointer" }}>
                <td style={{ fontSize: 10, color: "var(--text-tertiary)" }}>{isExpanded ? "\u25BC" : "\u25B6"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <span style={{ fontWeight: 500 }}>{da.date}</span>
                  <span style={{ marginLeft: 6, color: "var(--text-tertiary)", fontSize: 11 }}>{weekday}</span>
                </td>
                <td>
                  {isExpanded ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {da.activities.map((a, i) => (
                        <div key={i} style={{ padding: "3px 8px", background: "var(--accent-bg)", borderRadius: 4, fontSize: 12 }}>{a}</div>
                      ))}
                      {da.timesheetNames.length > 0 && (
                        <div style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 2 }}>From: {da.timesheetNames.join(", ")}</div>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: "var(--text-secondary)" }}>
                      {da.activities.slice(0, 2).join(", ")}
                      {da.activities.length > 2 && ` +${da.activities.length - 2} more`}
                    </span>
                  )}
                </td>
                <td style={{ textAlign: "center" }}><span className="entry-count-badge">{da.entryCount}</span></td>
                <td style={{ textAlign: "right", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{formatHours(da.hours)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {dailyActivities.length === 0 && (
        <div style={{ textAlign: "center", padding: 40, color: "var(--text-secondary)" }}>No data for selected filters</div>
      )}
      </>)}
    </div>
  );
}
