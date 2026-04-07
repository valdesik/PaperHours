import { useState, useEffect } from "react";
import type { Project } from "../../types/models";
import { getAllProjects } from "../../services/database";
import { useI18n } from "../../i18n";

interface SavedReport {
  name: string;
  config: string; // JSON
}

interface Props {
  onLoadReport: (configJson: string) => void;
}

export default function ReportsSidebarView({ onLoadReport }: Props) {
  const t = useI18n();
  const [projects, setProjects] = useState<Project[]>([]);
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);

  useEffect(() => {
    getAllProjects().then(setProjects);
    try {
      const stored = localStorage.getItem("savedReports");
      if (stored) setSavedReports(JSON.parse(stored));
    } catch {}
  }, []);

  return (
    <div className="home-sidebar">
      {/* Quick presets */}
      <div className="home-sidebar-section">
        <h5 className="home-sidebar-title">Quick Reports</h5>
        <button className="home-sidebar-btn" onClick={() => onLoadReport(JSON.stringify({
          groupBy: "project", sortBy: "hours", sortDir: "desc",
          dateFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
          dateTo: new Date().toISOString().split("T")[0],
        }))}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M3 13V8M7 13V5M11 13V3"/></svg>
          This Month by Project
        </button>
        <button className="home-sidebar-btn" onClick={() => {
          const d = new Date();
          const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7)); mon.setHours(0,0,0,0);
          const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
          onLoadReport(JSON.stringify({
            groupBy: "date", sortBy: "date", sortDir: "asc",
            dateFrom: mon.toISOString().split("T")[0],
            dateTo: sun.toISOString().split("T")[0],
          }));
        }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M2 6.5h12"/></svg>
          This Week Daily
        </button>
        <button className="home-sidebar-btn" onClick={() => onLoadReport(JSON.stringify({
          groupBy: "timesheet", sortBy: "hours", sortDir: "desc",
          dateFrom: `${new Date().getFullYear()}-01-01`,
          dateTo: new Date().toISOString().split("T")[0],
        }))}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2h8a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z"/><path d="M6 5h4M6 8h4M6 11h2"/></svg>
          Year by Timesheet
        </button>
      </div>

      {/* Saved reports */}
      {savedReports.length > 0 && (
        <div className="home-sidebar-section">
          <h5 className="home-sidebar-title">Saved Reports</h5>
          {savedReports.map((r, i) => (
            <button key={i} className="home-sidebar-btn" onClick={() => onLoadReport(r.config)}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2h5l4 4v7a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z"/><path d="M9 2v4h4"/></svg>
              {r.name}
            </button>
          ))}
        </div>
      )}

      {/* Projects list */}
      {projects.length > 0 && (
        <div className="home-sidebar-section">
          <h5 className="home-sidebar-title">{t.projects}</h5>
          <div style={{ padding: "0 10px", display: "flex", flexDirection: "column", gap: 2 }}>
            {projects.map((p) => (
              <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--text-secondary)" }}>
                <span className="cal-sb-filter-dot" style={{ background: p.colorHex }} />
                {p.name}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
