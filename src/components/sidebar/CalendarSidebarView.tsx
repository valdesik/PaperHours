import { useState, useEffect, useCallback, useMemo } from "react";
import type { Project, TimeEntry } from "../../types/models";
import {
  getAllTimesheets,
  getAllProjects,
  getTimesheetEntries,
} from "../../services/database";
import { formatHours } from "../../services/formatHours";
import { useI18n } from "../../i18n";

interface Props {
  year: number;
  month: number;
  onYearChange: (y: number) => void;
  onMonthChange: (m: number) => void;
  filterProjectId: string | null;
  onFilterProjectChange: (id: string | null) => void;
}

interface MonthEntry extends TimeEntry {
  projectId: string | null;
}

export default function CalendarSidebarView({
  year,
  month,
  onYearChange,
  onMonthChange,
  filterProjectId,
  onFilterProjectChange,
}: Props) {
  const t = useI18n();
  const [projects, setProjects] = useState<Project[]>([]);
  const [monthEntries, setMonthEntries] = useState<MonthEntry[]>([]);

  const load = useCallback(async () => {
    const [timesheets, projs] = await Promise.all([getAllTimesheets(), getAllProjects()]);
    setProjects(projs);
    const entries: MonthEntry[] = [];
    for (const ts of timesheets) {
      const ents = await getTimesheetEntries(ts.id);
      for (const e of ents) {
        const d = new Date(e.date);
        if (d.getFullYear() === year && d.getMonth() === month) {
          entries.push({ ...e, projectId: ts.projectId });
        }
      }
    }
    setMonthEntries(entries);
  }, [year, month]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!filterProjectId) return monthEntries;
    return monthEntries.filter((e) => e.projectId === filterProjectId);
  }, [monthEntries, filterProjectId]);

  // Stats
  const totalHours = filtered.reduce((s, e) => s + e.hours, 0);
  const workDays = useMemo(() => {
    const set = new Set<string>();
    for (const e of filtered) set.add(new Date(e.date).toISOString().split("T")[0]);
    return set.size;
  }, [filtered]);
  const avgPerDay = workDays > 0 ? totalHours / workDays : 0;

  // Busiest days
  const busiestDays = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filtered) {
      const key = new Date(e.date).toISOString().split("T")[0];
      map.set(key, (map.get(key) ?? 0) + e.hours);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([date, hours]) => ({ date, hours }));
  }, [filtered]);

  // Mini calendar
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = (() => {
    const d = new Date(year, month, 1).getDay();
    return d === 0 ? 6 : d - 1;
  })();
  const todayStr = (() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  })();

  const miniCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) miniCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) miniCells.push(d);
  while (miniCells.length % 7 !== 0) miniCells.push(null);

  // Days with entries (for dots on mini cal)
  const daysWithData = useMemo(() => {
    const set = new Set<number>();
    for (const e of filtered) {
      const d = new Date(e.date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        set.add(d.getDate());
      }
    }
    return set;
  }, [filtered, year, month]);

  function prevMonth() {
    if (month === 0) { onMonthChange(11); onYearChange(year - 1); }
    else onMonthChange(month - 1);
  }

  function nextMonth() {
    if (month === 11) { onMonthChange(0); onYearChange(year + 1); }
    else onMonthChange(month + 1);
  }

  const monthName = new Date(year, month).toLocaleDateString("en", { month: "short", year: "numeric" });

  function formatDayLabel(dateStr: string) {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" });
  }

  return (
    <div className="cal-sidebar">
      {/* Mini calendar */}
      <div className="cal-sb-section">
        <div className="cal-sb-mini-header">
          <button className="cal-sb-nav" onClick={prevMonth}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M7.5 2.5L4 6l3.5 3.5" /></svg>
          </button>
          <span className="cal-sb-month">{monthName}</span>
          <button className="cal-sb-nav" onClick={nextMonth}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 2.5L8 6l-3.5 3.5" /></svg>
          </button>
        </div>
        <div className="cal-sb-mini-grid">
          {"MTWTFSS".split("").map((d, i) => (
            <span key={i} className="cal-sb-mini-wday">{d}</span>
          ))}
          {miniCells.map((day, i) => {
            if (day === null) return <span key={`e${i}`} className="cal-sb-mini-cell" />;
            const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const isToday = key === todayStr;
            const hasData = daysWithData.has(day);
            return (
              <span
                key={key}
                className={`cal-sb-mini-cell ${isToday ? "cal-sb-today" : ""} ${hasData ? "cal-sb-has-data" : ""}`}
              >
                {day}
              </span>
            );
          })}
        </div>
      </div>

      {/* Summary */}
      <div className="cal-sb-section">
        <h5 className="cal-sb-title">{t.summary}</h5>
        <div className="cal-sb-stats">
          <div className="cal-sb-stat">
            <span className="cal-sb-stat-val">{formatHours(totalHours)}</span>
            <span className="cal-sb-stat-label">{t.hours}</span>
          </div>
          <div className="cal-sb-stat">
            <span className="cal-sb-stat-val">{workDays}</span>
            <span className="cal-sb-stat-label">{t.workDays}</span>
          </div>
          <div className="cal-sb-stat">
            <span className="cal-sb-stat-val">{formatHours(avgPerDay)}</span>
            <span className="cal-sb-stat-label">{t.avgPerDay}</span>
          </div>
        </div>
      </div>

      {/* Project filter */}
      {projects.length > 0 && (
        <div className="cal-sb-section">
          <h5 className="cal-sb-title">{t.projects}</h5>
          <div className="cal-sb-filters">
            <button
              className={`cal-sb-filter ${filterProjectId === null ? "cal-sb-filter-active" : ""}`}
              onClick={() => onFilterProjectChange(null)}
            >
              {t.all}
            </button>
            {projects.map((p) => (
              <button
                key={p.id}
                className={`cal-sb-filter ${filterProjectId === p.id ? "cal-sb-filter-active" : ""}`}
                onClick={() => onFilterProjectChange(filterProjectId === p.id ? null : p.id)}
              >
                <span className="cal-sb-filter-dot" style={{ background: p.colorHex }} />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Busiest days */}
      {busiestDays.length > 0 && (
        <div className="cal-sb-section">
          <h5 className="cal-sb-title">{t.busiestDays}</h5>
          <div className="cal-sb-busy">
            {busiestDays.map((d, i) => (
              <div key={d.date} className="cal-sb-busy-row">
                <span className="cal-sb-busy-rank">{i + 1}</span>
                <span className="cal-sb-busy-date">{formatDayLabel(d.date)}</span>
                <span className="cal-sb-busy-hours">{formatHours(d.hours)}h</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
