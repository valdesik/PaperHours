import { useMemo } from "react";
import type { TimeEntry } from "../types/models";
import { formatHours } from "../services/formatHours";

interface Props {
  entries: TimeEntry[];
  goal: number;
  label: string;
  daysInPeriod: number;
  periodStart: Date;
}

export default function BurndownChart({ entries, goal, label, daysInPeriod, periodStart }: Props) {
  if (goal <= 0) return null;

  const data = useMemo(() => {
    const points: { day: number; actual: number; ideal: number }[] = [];
    let cumulative = 0;

    for (let i = 0; i <= daysInPeriod; i++) {
      const d = new Date(periodStart);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split("T")[0];

      const dayHours = entries
        .filter((e) => new Date(e.date).toISOString().split("T")[0] === dateStr)
        .reduce((s, e) => s + e.hours, 0);

      cumulative += dayHours;

      // Only include up to today
      if (d <= new Date()) {
        points.push({
          day: i,
          actual: cumulative,
          ideal: (goal / daysInPeriod) * (i + 1),
        });
      }
    }
    return points;
  }, [entries, goal, daysInPeriod, periodStart]);

  if (data.length === 0) return null;

  const maxY = Math.max(goal, ...data.map((d) => d.actual)) * 1.1;
  const w = 100;
  const h = 60;

  const actualPath = data
    .map((p, i) => `${i === 0 ? "M" : "L"} ${(p.day / daysInPeriod) * w} ${h - (p.actual / maxY) * h}`)
    .join(" ");

  const idealPath = `M 0 ${h} L ${w} ${h - (goal / maxY) * h}`;

  const lastActual = data[data.length - 1]?.actual ?? 0;
  const pct = Math.round((lastActual / goal) * 100);

  return (
    <div className="burndown">
      <div className="burndown-header">
        <span className="burndown-label">{label}</span>
        <span className="burndown-pct">{pct}%</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="burndown-svg" preserveAspectRatio="none">
        {/* Ideal line */}
        <path d={idealPath} fill="none" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 2" />
        {/* Goal line */}
        <line x1="0" y1={h - (goal / maxY) * h} x2={w} y2={h - (goal / maxY) * h} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="2 2" />
        {/* Actual line */}
        <path d={actualPath} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="burndown-footer">
        <span>{formatHours(lastActual)}h</span>
        <span style={{ color: "var(--text-tertiary)" }}>{formatHours(goal)}h goal</span>
      </div>
    </div>
  );
}
