import { useState, useEffect, useCallback, useMemo } from "react";
import type { TimeEntry } from "../types/models";
import { getAllTimesheets, getTimesheetEntries } from "../services/database";
import { formatHours } from "../services/formatHours";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function ComparisonView() {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [yearA, setYearA] = useState(new Date().getFullYear());
  const [monthA, setMonthA] = useState(new Date().getMonth() - 1 < 0 ? 11 : new Date().getMonth() - 1);
  const [yearB, setYearB] = useState(new Date().getFullYear());
  const [monthB, setMonthB] = useState(new Date().getMonth());

  const load = useCallback(async () => {
    const ts = await getAllTimesheets();
    const ents: TimeEntry[] = [];
    for (const t of ts) {
      ents.push(...(await getTimesheetEntries(t.id)));
    }
    setEntries(ents);
  }, []);

  useEffect(() => { load(); }, [load]);

  const years = useMemo(() => {
    const s = new Set(entries.map((e) => new Date(e.date).getFullYear()));
    s.add(new Date().getFullYear());
    return [...s].sort((a, b) => b - a);
  }, [entries]);

  function getMonthEntries(year: number, month: number) {
    return entries.filter((e) => {
      const d = new Date(e.date);
      return d.getFullYear() === year && d.getMonth() === month;
    });
  }

  const entsA = useMemo(() => getMonthEntries(yearA, monthA), [entries, yearA, monthA]);
  const entsB = useMemo(() => getMonthEntries(yearB, monthB), [entries, yearB, monthB]);

  function calcStats(ents: TimeEntry[]) {
    const hours = ents.reduce((s, e) => s + e.hours, 0);
    const days = new Set(ents.map((e) => new Date(e.date).toDateString())).size;
    const avg = days > 0 ? hours / days : 0;
    return { hours, entries: ents.length, days, avg };
  }

  const statsA = useMemo(() => calcStats(entsA), [entsA]);
  const statsB = useMemo(() => calcStats(entsB), [entsB]);

  function diff(a: number, b: number) {
    const d = b - a;
    if (d === 0) return <span style={{ color: "var(--text-tertiary)" }}>—</span>;
    const color = d > 0 ? "var(--success)" : "var(--danger)";
    return <span style={{ color, fontWeight: 500 }}>{d > 0 ? "+" : ""}{formatHours(d)}</span>;
  }

  const labelA = `${MONTHS[monthA]} ${yearA}`;
  const labelB = `${MONTHS[monthB]} ${yearB}`;

  return (
    <div className="stats-container">
      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20 }}>Compare Months</h2>

      <div style={{ display: "flex", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>A:</span>
          <select className="field-select" value={yearA} onChange={(e) => setYearA(+e.target.value)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select className="field-select" value={monthA} onChange={(e) => setMonthA(+e.target.value)}>
            {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
        </div>
        <span style={{ fontSize: 16, color: "var(--text-tertiary)", alignSelf: "center" }}>vs</span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>B:</span>
          <select className="field-select" value={yearB} onChange={(e) => setYearB(+e.target.value)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select className="field-select" value={monthB} onChange={(e) => setMonthB(+e.target.value)}>
            {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
        </div>
      </div>

      <table className="entry-table" style={{ marginBottom: 24 }}>
        <thead>
          <tr>
            <th>Metric</th>
            <th style={{ textAlign: "right" }}>{labelA}</th>
            <th style={{ textAlign: "right" }}>{labelB}</th>
            <th style={{ textAlign: "right" }}>Diff</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Total Hours</td>
            <td style={{ textAlign: "right", fontWeight: 500 }}>{formatHours(statsA.hours)}</td>
            <td style={{ textAlign: "right", fontWeight: 500 }}>{formatHours(statsB.hours)}</td>
            <td style={{ textAlign: "right" }}>{diff(statsA.hours, statsB.hours)}</td>
          </tr>
          <tr>
            <td>Entries</td>
            <td style={{ textAlign: "right" }}>{statsA.entries}</td>
            <td style={{ textAlign: "right" }}>{statsB.entries}</td>
            <td style={{ textAlign: "right" }}>{diff(statsA.entries, statsB.entries)}</td>
          </tr>
          <tr>
            <td>Work Days</td>
            <td style={{ textAlign: "right" }}>{statsA.days}</td>
            <td style={{ textAlign: "right" }}>{statsB.days}</td>
            <td style={{ textAlign: "right" }}>{diff(statsA.days, statsB.days)}</td>
          </tr>
          <tr>
            <td>Avg Hours/Day</td>
            <td style={{ textAlign: "right" }}>{formatHours(statsA.avg)}</td>
            <td style={{ textAlign: "right" }}>{formatHours(statsB.avg)}</td>
            <td style={{ textAlign: "right" }}>{diff(statsA.avg, statsB.avg)}</td>
          </tr>
        </tbody>
      </table>

      {/* Visual bar comparison */}
      <h4 className="stats-section-title">Hours Comparison</h4>
      <div style={{ display: "flex", gap: 16, marginBottom: 24, alignItems: "flex-end", height: 120 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: "var(--accent)" }}>{formatHours(statsA.hours)}</span>
          <div style={{
            width: "100%",
            maxWidth: 120,
            height: `${Math.max(8, (statsA.hours / Math.max(statsA.hours, statsB.hours, 1)) * 80)}px`,
            background: "var(--accent)",
            borderRadius: "6px 6px 0 0",
            opacity: 0.8,
          }} />
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{labelA}</span>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: "var(--success)" }}>{formatHours(statsB.hours)}</span>
          <div style={{
            width: "100%",
            maxWidth: 120,
            height: `${Math.max(8, (statsB.hours / Math.max(statsA.hours, statsB.hours, 1)) * 80)}px`,
            background: "var(--success)",
            borderRadius: "6px 6px 0 0",
            opacity: 0.8,
          }} />
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{labelB}</span>
        </div>
      </div>
    </div>
  );
}
