import { useState, useEffect, useCallback, useMemo } from "react";
import type { Project, TimeEntry } from "../types/models";
import { getAllTimesheets, getAllProjects, getTimesheetEntries } from "../services/database";
import { formatHours } from "../services/formatHours";
import { formatDateISO } from "../services/formatDate";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile, writeFile } from "@tauri-apps/plugin-fs";
import * as XLSX from "xlsx";

type GroupBy = "none" | "project" | "timesheet" | "date" | "month" | "week";
type SortField = "date" | "hours" | "description" | "project";

interface ReportConfig {
  name: string;
  dateFrom: string;
  dateTo: string;
  projectIds: string[];
  groupBy: GroupBy;
  sortBy: SortField;
  sortDir: "asc" | "desc";
  showColumns: { date: boolean; description: boolean; hours: boolean; project: boolean; taskUrl: boolean };
}

const defaultConfig = (): ReportConfig => ({
  name: "Custom Report",
  dateFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
  dateTo: new Date().toISOString().split("T")[0],
  projectIds: [],
  groupBy: "project",
  sortBy: "date",
  sortDir: "asc",
  showColumns: { date: true, description: true, hours: true, project: true, taskUrl: false },
});

// Quick presets
const PRESETS = [
  { label: "This Month", getRange: () => {
    const now = new Date();
    return { from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0], to: now.toISOString().split("T")[0] };
  }},
  { label: "Last Month", getRange: () => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: first.toISOString().split("T")[0], to: last.toISOString().split("T")[0] };
  }},
  { label: "This Week", getRange: () => {
    const now = new Date();
    const mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return { from: mon.toISOString().split("T")[0], to: now.toISOString().split("T")[0] };
  }},
  { label: "This Year", getRange: () => {
    const now = new Date();
    return { from: `${now.getFullYear()}-01-01`, to: now.toISOString().split("T")[0] };
  }},
  { label: "All Time", getRange: () => ({ from: "2020-01-01", to: "2030-12-31" }) },
];

interface EnrichedEntry extends TimeEntry {
  projectName: string;
  projectColor: string;
  timesheetName: string;
}

export default function ReportBuilder({ initialConfig }: { initialConfig?: string }) {
  const [config, setConfig] = useState<ReportConfig>(() => {
    if (initialConfig) {
      try { return { ...defaultConfig(), ...JSON.parse(initialConfig) }; } catch {}
    }
    return defaultConfig();
  });
  const [savedConfigs, setSavedConfigs] = useState<ReportConfig[]>(() => {
    try { return JSON.parse(localStorage.getItem("reportConfigs") ?? "[]"); } catch { return []; }
  });
  const [entries, setEntries] = useState<EnrichedEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  // Update config when sidebar sends a new preset
  useEffect(() => {
    if (initialConfig) {
      try { setConfig((prev) => ({ ...prev, ...JSON.parse(initialConfig) })); } catch {}
    }
  }, [initialConfig]);

  const load = useCallback(async () => {
    const [ts, projs] = await Promise.all([getAllTimesheets(), getAllProjects()]);
    setProjects(projs);
    const all: EnrichedEntry[] = [];
    for (const t of ts) {
      const ents = await getTimesheetEntries(t.id);
      const proj = projs.find((p) => p.id === t.projectId);
      for (const e of ents) {
        all.push({
          ...e,
          projectName: proj?.name ?? "Unassigned",
          projectColor: proj?.colorHex ?? "var(--text-tertiary)",
          timesheetName: t.personName || t.fileName || "Untitled",
        });
      }
    }
    setEntries(all);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Filtering
  const filtered = useMemo(() => entries.filter((e) => {
    const d = new Date(e.date).toISOString().split("T")[0];
    if (d < config.dateFrom || d > config.dateTo) return false;
    if (config.projectIds.length > 0) {
      if (!config.projectIds.some((pid) => projects.find((p) => p.id === pid)?.name === e.projectName)) return false;
    }
    return true;
  }), [entries, config, projects]);

  // Sorting
  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    let cmp = 0;
    if (config.sortBy === "date") cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
    else if (config.sortBy === "hours") cmp = a.hours - b.hours;
    else if (config.sortBy === "description") cmp = a.descriptionText.localeCompare(b.descriptionText);
    else if (config.sortBy === "project") cmp = a.projectName.localeCompare(b.projectName);
    return config.sortDir === "asc" ? cmp : -cmp;
  }), [filtered, config]);

  // Grouping
  const grouped = useMemo(() => {
    if (config.groupBy === "none") return [{ key: "All", entries: sorted, hours: sorted.reduce((s, e) => s + e.hours, 0) }];
    const map = new Map<string, EnrichedEntry[]>();
    for (const e of sorted) {
      let key = "";
      if (config.groupBy === "project") key = e.projectName;
      else if (config.groupBy === "timesheet") key = e.timesheetName;
      else if (config.groupBy === "date") key = formatDateISO(e.date);
      else if (config.groupBy === "month") { const d = new Date(e.date); key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
      else if (config.groupBy === "week") { const d = new Date(e.date); const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); key = `Week of ${formatDateISO(s.toISOString())}`; }
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return [...map.entries()].map(([key, ents]) => ({ key, entries: ents, hours: ents.reduce((s, e) => s + e.hours, 0) }));
  }, [sorted, config]);

  const totalHours = filtered.reduce((s, e) => s + e.hours, 0);
  const totalEntries = filtered.length;
  const workDays = new Set(filtered.map((e) => formatDateISO(e.date))).size;

  // Project breakdown for mini chart
  const projectBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; color: string; hours: number }>();
    for (const e of filtered) {
      const ex = map.get(e.projectName) ?? { name: e.projectName, color: e.projectColor, hours: 0 };
      ex.hours += e.hours;
      map.set(e.projectName, ex);
    }
    return [...map.values()].sort((a, b) => b.hours - a.hours);
  }, [filtered]);

  function saveConfig() {
    const updated = [...savedConfigs.filter((c) => c.name !== config.name), config];
    setSavedConfigs(updated);
    localStorage.setItem("reportConfigs", JSON.stringify(updated));
  }

  function deleteConfig(name: string) {
    const updated = savedConfigs.filter((c) => c.name !== name);
    setSavedConfigs(updated);
    localStorage.setItem("reportConfigs", JSON.stringify(updated));
  }

  function getExportData() {
    const cols = config.showColumns;
    return sorted.map((e) => ({
      ...(cols.date ? { Date: formatDateISO(e.date) } : {}),
      ...(cols.description ? { Description: e.descriptionText } : {}),
      ...(cols.hours ? { Hours: e.hours } : {}),
      ...(cols.project ? { Project: e.projectName } : {}),
      ...(cols.taskUrl ? { "Task URL": e.taskUrl ?? "" } : {}),
    }));
  }

  async function exportCSV() {
    const data = getExportData();
    if (data.length === 0) return;
    const headers = Object.keys(data[0]);
    const csv = [headers.join("\t"), ...data.map((r) => headers.map((h) => String((r as Record<string, unknown>)[h] ?? "")).join("\t"))].join("\n");
    const path = await save({ defaultPath: `${config.name}.csv`, filters: [{ name: "CSV", extensions: ["csv"] }] });
    if (path) await writeTextFile(path, csv);
  }

  async function exportExcel() {
    const data = getExportData();
    if (data.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = Object.keys(data[0]).map((k) => ({ wch: k === "Description" ? 40 : k === "Task URL" ? 30 : 12 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const path = await save({ defaultPath: `${config.name}.xlsx`, filters: [{ name: "Excel", extensions: ["xlsx"] }] });
    if (path) await writeFile(path, new Uint8Array(buf));
  }

  function toggleProject(id: string) {
    setConfig((c) => ({
      ...c,
      projectIds: c.projectIds.includes(id) ? c.projectIds.filter((p) => p !== id) : [...c.projectIds, id],
    }));
  }


  return (
    <div className="report">
      {/* Header */}
      <div className="report-header">
        <h2 className="report-title">Reports</h2>
        <div className="report-actions">
          <button className="btn btn-sm" onClick={exportCSV}>Export CSV</button>
          <button className="btn btn-sm" onClick={exportExcel}>Export Excel</button>
        </div>
      </div>

      {/* Saved templates */}
      {savedConfigs.length > 0 && (
        <div className="report-templates">
          {savedConfigs.map((c) => (
            <div key={c.name} className="report-template-chip">
              <button className="report-template-btn" onClick={() => setConfig(c)}>{c.name}</button>
              <button className="report-template-x" onClick={() => deleteConfig(c.name)}>&times;</button>
            </div>
          ))}
        </div>
      )}

      <div className="report-layout">
        {/* Left: Filters */}
        <div className="report-filters">
          {/* Date range */}
          <div className="report-filter-section">
            <label className="report-filter-label">Date Range</label>
            <div className="report-presets">
              {PRESETS.map((p) => (
                <button key={p.label} className="report-preset-btn" onClick={() => {
                  const r = p.getRange();
                  setConfig((c) => ({ ...c, dateFrom: r.from, dateTo: r.to }));
                }}>{p.label}</button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <input type="date" className="field-input" style={{ flex: 1, fontSize: 11 }} value={config.dateFrom} onChange={(e) => setConfig((c) => ({ ...c, dateFrom: e.target.value }))} />
              <input type="date" className="field-input" style={{ flex: 1, fontSize: 11 }} value={config.dateTo} onChange={(e) => setConfig((c) => ({ ...c, dateTo: e.target.value }))} />
            </div>
          </div>

          {/* Projects */}
          <div className="report-filter-section">
            <label className="report-filter-label">Projects</label>
            <div className="report-project-pills">
              <button className={`report-pill ${config.projectIds.length === 0 ? "report-pill-active" : ""}`} onClick={() => setConfig((c) => ({ ...c, projectIds: [] }))}>All</button>
              {projects.map((p) => (
                <button key={p.id} className={`report-pill ${config.projectIds.includes(p.id) ? "report-pill-active" : ""}`} onClick={() => toggleProject(p.id)}>
                  <span className="project-dot" style={{ background: p.colorHex }} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Group & Sort */}
          <div className="report-filter-section">
            <label className="report-filter-label">Group by</label>
            <div className="segmented" style={{ width: "100%" }}>
              {(["none", "project", "date", "week", "month"] as GroupBy[]).map((g) => (
                <button key={g} className={`segmented-option ${config.groupBy === g ? "active" : ""}`} onClick={() => setConfig((c) => ({ ...c, groupBy: g }))} style={{ flex: 1, fontSize: 10, padding: "3px 4px" }}>
                  {g === "none" ? "—" : g.charAt(0).toUpperCase() + g.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="report-filter-section">
            <label className="report-filter-label">Columns</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {(Object.keys(config.showColumns) as (keyof typeof config.showColumns)[]).map((col) => (
                <label key={col} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, cursor: "pointer" }}>
                  <input type="checkbox" checked={config.showColumns[col]} onChange={() => setConfig((c) => ({ ...c, showColumns: { ...c.showColumns, [col]: !c.showColumns[col] } }))} style={{ width: 14, height: 14 }} />
                  {col.charAt(0).toUpperCase() + col.slice(1)}
                </label>
              ))}
            </div>
          </div>

          {/* Save */}
          <div className="report-filter-section">
            <div style={{ display: "flex", gap: 6 }}>
              <input className="field-input" value={config.name} onChange={(e) => setConfig((c) => ({ ...c, name: e.target.value }))} style={{ flex: 1, fontSize: 11 }} placeholder="Report name" />
              <button className="btn btn-sm btn-primary" onClick={saveConfig}>Save</button>
            </div>
          </div>
        </div>

        {/* Right: Results */}
        <div className="report-results">
          {/* Summary */}
          <div className="report-summary">
            <div className="report-stat">
              <div className="report-stat-value">{formatHours(totalHours)}</div>
              <div className="report-stat-label">Hours</div>
            </div>
            <div className="report-stat">
              <div className="report-stat-value">{totalEntries}</div>
              <div className="report-stat-label">Entries</div>
            </div>
            <div className="report-stat">
              <div className="report-stat-value">{workDays}</div>
              <div className="report-stat-label">Days</div>
            </div>
            <div className="report-stat">
              <div className="report-stat-value">{workDays > 0 ? formatHours(totalHours / workDays) : "0"}</div>
              <div className="report-stat-label">Avg/Day</div>
            </div>
          </div>

          {/* Project bars */}
          {projectBreakdown.length > 1 && (
            <div className="report-bars">
              {projectBreakdown.map((pb) => (
                <div key={pb.name} className="report-bar-row">
                  <span className="report-bar-name">
                    <span className="project-dot" style={{ background: pb.color }} />
                    {pb.name}
                  </span>
                  <div className="report-bar-track">
                    <div className="report-bar-fill" style={{ width: `${(pb.hours / (projectBreakdown[0]?.hours || 1)) * 100}%`, background: pb.color }} />
                  </div>
                  <span className="report-bar-hours">{formatHours(pb.hours)}h</span>
                </div>
              ))}
            </div>
          )}

          {/* Data table */}
          {grouped.map((group) => (
            <div key={group.key} className="report-group">
              {config.groupBy !== "none" && (
                <div className="report-group-header">
                  <span>{group.key}</span>
                  <span className="report-group-meta">{group.entries.length} entries &middot; {formatHours(group.hours)}h</span>
                </div>
              )}
              <table className="entry-table">
                <thead>
                  <tr>
                    {config.showColumns.date && <th onClick={() => setConfig((c) => ({ ...c, sortBy: "date", sortDir: c.sortBy === "date" && c.sortDir === "asc" ? "desc" : "asc" }))} style={{ cursor: "pointer" }}>Date {config.sortBy === "date" && (config.sortDir === "asc" ? "▲" : "▼")}</th>}
                    {config.showColumns.description && <th onClick={() => setConfig((c) => ({ ...c, sortBy: "description", sortDir: c.sortBy === "description" && c.sortDir === "asc" ? "desc" : "asc" }))} style={{ cursor: "pointer" }}>Description {config.sortBy === "description" && (config.sortDir === "asc" ? "▲" : "▼")}</th>}
                    {config.showColumns.hours && <th onClick={() => setConfig((c) => ({ ...c, sortBy: "hours", sortDir: c.sortBy === "hours" && c.sortDir === "asc" ? "desc" : "asc" }))} style={{ cursor: "pointer", textAlign: "right" }}>Hours {config.sortBy === "hours" && (config.sortDir === "asc" ? "▲" : "▼")}</th>}
                    {config.showColumns.project && <th onClick={() => setConfig((c) => ({ ...c, sortBy: "project", sortDir: c.sortBy === "project" && c.sortDir === "asc" ? "desc" : "asc" }))} style={{ cursor: "pointer" }}>Project {config.sortBy === "project" && (config.sortDir === "asc" ? "▲" : "▼")}</th>}
                    {config.showColumns.taskUrl && <th>Link</th>}
                  </tr>
                </thead>
                <tbody>
                  {group.entries.map((e) => (
                    <tr key={e.id}>
                      {config.showColumns.date && <td style={{ whiteSpace: "nowrap" }}>{formatDateISO(e.date)}</td>}
                      {config.showColumns.description && <td>{e.descriptionText}</td>}
                      {config.showColumns.hours && <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 500 }}>{formatHours(e.hours)}</td>}
                      {config.showColumns.project && <td><span className="project-dot" style={{ background: e.projectColor, marginRight: 6 }} />{e.projectName}</td>}
                      {config.showColumns.taskUrl && <td style={{ fontSize: 11 }}>{e.taskUrl ? <a href={e.taskUrl} target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>link</a> : ""}</td>}
                    </tr>
                  ))}
                </tbody>
                {config.groupBy !== "none" && (
                  <tfoot>
                    <tr>
                      <td colSpan={Object.values(config.showColumns).filter(Boolean).length} style={{ textAlign: "right", fontWeight: 600, paddingTop: 8 }}>
                        Subtotal: {formatHours(group.hours)}h
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          ))}

          {/* Total footer */}
          {config.groupBy !== "none" && filtered.length > 0 && (
            <div className="report-total">
              Total: {formatHours(totalHours)}h across {totalEntries} entries
            </div>
          )}

          {filtered.length === 0 && (
            <div className="report-empty">No entries match the selected filters. Try adjusting the date range or project selection.</div>
          )}
        </div>
      </div>
    </div>
  );
}
