import { useState, useEffect, useCallback, useMemo } from "react";
import type { Timesheet, TimeEntry } from "../types/models";
import { getAllTimesheets, getTimesheetEntries } from "../services/database";
import { formatHours } from "../services/formatHours";
import { useI18n } from "../i18n";

interface Props {
  year: number;
}

/** Map of "YYYY-MM-DD" -> total hours */
type DayHoursMap = Map<string, number>;

function getIntensityClass(hours: number): string {
  if (hours <= 0) return "heatmap-level-0";
  if (hours <= 2) return "heatmap-level-1";
  if (hours <= 4) return "heatmap-level-2";
  if (hours <= 6) return "heatmap-level-3";
  return "heatmap-level-4";
}

/**
 * Build a grid of 53 columns x 7 rows.
 * Each cell is either a valid date string or null (padding).
 * Week columns start on Sunday (day 0).
 */
function buildYearGrid(year: number): (string | null)[][] {
  const weeks: (string | null)[][] = [];
  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);

  // Start from the Sunday on or before Jan 1
  const startDay = jan1.getDay(); // 0=Sun
  const gridStart = new Date(jan1);
  gridStart.setDate(gridStart.getDate() - startDay);

  let cursor = new Date(gridStart);

  while (cursor <= dec31 || weeks.length < 1) {
    const week: (string | null)[] = [];
    for (let d = 0; d < 7; d++) {
      if (cursor.getFullYear() === year) {
        const iso = cursor.toISOString().slice(0, 10);
        week.push(iso);
      } else {
        week.push(null);
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
    // Stop once we've passed the year
    if (cursor.getFullYear() > year && weeks.length >= 52) break;
  }

  return weeks;
}

/**
 * Return month label positions: which week index each month starts at.
 */
function getMonthLabels(
  weeks: (string | null)[][],
  year: number,
  t: ReturnType<typeof useI18n>,
): { label: string; weekIndex: number }[] {
  const monthKeys = [
    "jan", "feb", "mar", "apr", "may", "jun",
    "jul", "aug", "sep", "oct", "nov", "dec",
  ] as const;
  const result: { label: string; weekIndex: number }[] = [];
  const seen = new Set<number>();

  for (let wi = 0; wi < weeks.length; wi++) {
    for (const cell of weeks[wi]) {
      if (cell) {
        const d = new Date(cell);
        // Only include months from the target year
        if (d.getFullYear() !== year) break;
        const month = d.getMonth();
        if (!seen.has(month)) {
          seen.add(month);
          result.push({ label: t[monthKeys[month]], weekIndex: wi });
        }
        break;
      }
    }
  }

  return result;
}

export default function HeatmapView({ year }: Props) {
  const t = useI18n();
  const [dayHours, setDayHours] = useState<DayHoursMap>(new Map());
  const [loading, setLoading] = useState(true);
  const [tooltip, setTooltip] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const timesheets: Timesheet[] = await getAllTimesheets();
    const map: DayHoursMap = new Map();

    for (const ts of timesheets) {
      const entries: TimeEntry[] = await getTimesheetEntries(ts.id);
      for (const entry of entries) {
        const d = new Date(entry.date);
        if (d.getFullYear() === year) {
          const key = entry.date.slice(0, 10);
          map.set(key, (map.get(key) ?? 0) + entry.hours);
        }
      }
    }

    setDayHours(map);
    setLoading(false);
  }, [year]);

  useEffect(() => {
    load();
  }, [load]);

  const weeks = useMemo(() => buildYearGrid(year), [year]);
  const monthLabels = useMemo(() => getMonthLabels(weeks, year, t), [weeks, year, t]);

  const handleMouseEnter = (
    e: React.MouseEvent<HTMLDivElement>,
    dateStr: string | null,
  ) => {
    if (!dateStr) return;
    const hours = dayHours.get(dateStr) ?? 0;
    const rect = e.currentTarget.getBoundingClientRect();
    const dateObj = new Date(dateStr + "T00:00:00");
    const formatted = dateObj.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    setTooltip({
      text: `${formatted} — ${formatHours(hours)}h`,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
    });
  };

  const handleMouseLeave = () => {
    setTooltip(null);
  };

  if (loading) {
    return <div className="heatmap-container">{t.loading}</div>;
  }

  // Day labels: rows 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  const dayLabels: (string | null)[] = [
    null,
    t.heatmapMon,
    null,
    t.heatmapWed,
    null,
    t.heatmapFri,
    null,
  ];

  return (
    <div className="heatmap-container">
      {/* Month labels row */}
      <div className="heatmap-months">
        {monthLabels.map((m, i) => (
          <span
            key={i}
            className="heatmap-month-label"
            style={{ left: 32 + m.weekIndex * 13 }}
          >
            {m.label}
          </span>
        ))}
      </div>

      {/* Grid: 7 rows (Sun-Sat) x N week-columns */}
      <div className="heatmap-grid" style={{ gridTemplateColumns: `auto repeat(${weeks.length}, 11px)` }}>
        {Array.from({ length: 7 }, (_, dayIndex) => (
          <div key={`row-${dayIndex}`} className="heatmap-row">
            <div className="heatmap-day-label">
              {dayLabels[dayIndex] ?? ""}
            </div>
            {weeks.map((week, wi) => {
              const dateStr = week[dayIndex] ?? null;
              const hours = dateStr ? (dayHours.get(dateStr) ?? 0) : 0;
              return (
                <div
                  key={wi}
                  className={`heatmap-cell ${dateStr ? getIntensityClass(hours) : "heatmap-empty"}`}
                  onMouseEnter={(e) => handleMouseEnter(e, dateStr)}
                  onMouseLeave={handleMouseLeave}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="heatmap-legend">
        <span className="heatmap-legend-text">{t.heatmapLess}</span>
        <div className="heatmap-cell heatmap-level-0" />
        <div className="heatmap-cell heatmap-level-1" />
        <div className="heatmap-cell heatmap-level-2" />
        <div className="heatmap-cell heatmap-level-3" />
        <div className="heatmap-cell heatmap-level-4" />
        <span className="heatmap-legend-text">{t.heatmapMore}</span>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="heatmap-tooltip"
          style={{
            left: tooltip.x,
            top: tooltip.y,
          }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}
