import { useState, useEffect, useCallback, useMemo } from "react";
import type { TimeEntry } from "../types/models";
import {
  getAllTimesheets,
  getAllProjects,
  getTimesheetEntries,
} from "../services/database";
import { formatHours } from "../services/formatHours";

interface Props {
  onSelectTimesheet: (id: string) => void;
  year: number;
  month: number;
  onYearChange: (y: number) => void;
  onMonthChange: (m: number) => void;
  filterProjectId: string | null;
}

export interface CalendarEntry extends TimeEntry {
  tsName: string;
  tsId: string;
  projectColor?: string;
  projectId: string | null;
}

interface DayEntries {
  date: string;
  entries: CalendarEntry[];
  totalHours: number;
}

export default function CalendarView({ onSelectTimesheet, year, month, onYearChange, onMonthChange, filterProjectId }: Props) {
  const [allEntries, setAllEntries] = useState<CalendarEntry[]>([]);

  const load = useCallback(async () => {
    const [timesheets, projects] = await Promise.all([getAllTimesheets(), getAllProjects()]);
    const entries: typeof allEntries = [];
    for (const ts of timesheets) {
      const ents = await getTimesheetEntries(ts.id);
      const proj = projects.find((p) => p.id === ts.projectId);
      for (const e of ents) {
        entries.push({
          ...e,
          tsName: ts.personName || ts.fileName || "Untitled",
          tsId: ts.id,
          projectColor: proj?.colorHex,
          projectId: ts.projectId,
        });
      }
    }
    setAllEntries(entries);
  }, []);

  useEffect(() => { load(); }, [load]);

  const daysInMonth = useMemo(() => {
    return new Date(year, month + 1, 0).getDate();
  }, [year, month]);

  const firstDayOfWeek = useMemo(() => {
    const d = new Date(year, month, 1).getDay();
    return d === 0 ? 6 : d - 1; // Monday=0
  }, [year, month]);

  const filtered = useMemo(() => {
    if (!filterProjectId) return allEntries;
    return allEntries.filter((e) => e.projectId === filterProjectId);
  }, [allEntries, filterProjectId]);

  const dayMap = useMemo(() => {
    const map = new Map<string, DayEntries>();
    for (const e of filtered) {
      const d = new Date(e.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!map.has(key)) {
        map.set(key, { date: key, entries: [], totalHours: 0 });
      }
      const day = map.get(key)!;
      day.entries.push(e);
      day.totalHours += e.hours;
    }
    return map;
  }, [filtered]);

  function prevMonth() {
    if (month === 0) { onMonthChange(11); onYearChange(year - 1); }
    else onMonthChange(month - 1);
  }

  function nextMonth() {
    if (month === 11) { onMonthChange(0); onYearChange(year + 1); }
    else onMonthChange(month + 1);
  }

  function goToday() {
    const now = new Date();
    onYearChange(now.getFullYear());
    onMonthChange(now.getMonth());
  }

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  const monthName = new Date(year, month).toLocaleDateString("en", { month: "long", year: "numeric" });
  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Build calendar grid (6 rows max)
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  // Month total
  const monthTotal = useMemo(() => {
    let total = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const day = dayMap.get(key);
      if (day) total += day.totalHours;
    }
    return total;
  }, [dayMap, year, month, daysInMonth]);

  return (
    <div className="cal-container">
      <div className="cal-header">
        <div className="cal-nav">
          <button className="btn btn-sm" onClick={prevMonth}>&larr;</button>
          <h3 className="cal-title">{monthName}</h3>
          <button className="btn btn-sm" onClick={nextMonth}>&rarr;</button>
        </div>
        <div className="cal-header-right">
          <span className="cal-month-total">{formatHours(monthTotal)}h this month</span>
          <button className="btn btn-sm" onClick={goToday}>Today</button>
        </div>
      </div>

      <div className="cal-grid">
        {weekDays.map((wd) => (
          <div key={wd} className="cal-weekday">{wd}</div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={`empty-${i}`} className="cal-cell cal-empty" />;
          const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const data = dayMap.get(key);
          const isToday = key === todayStr;
          const isWeekend = (i % 7) >= 5;

          return (
            <div
              key={key}
              className={`cal-cell ${isToday ? "cal-today" : ""} ${isWeekend ? "cal-weekend" : ""} ${data ? "cal-has-data" : ""}`}
            >
              <div className="cal-day-num">{day}</div>
              {data && (
                <>
                  <div className="cal-hours">{formatHours(data.totalHours)}h</div>
                  <div className="cal-entries">
                    {data.entries.slice(0, 3).map((e, idx) => (
                      <div
                        key={idx}
                        className="cal-entry"
                        onClick={() => onSelectTimesheet(e.tsId)}
                        title={`${e.descriptionText} (${formatHours(e.hours)}h)`}
                      >
                        {e.projectColor && (
                          <span className="cal-entry-dot" style={{ background: e.projectColor }} />
                        )}
                        <span className="cal-entry-text">{e.descriptionText || "No desc"}</span>
                      </div>
                    ))}
                    {data.entries.length > 3 && (
                      <div className="cal-more">+{data.entries.length - 3} more</div>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
