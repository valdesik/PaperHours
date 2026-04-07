import { useState, useEffect, useCallback } from "react";
import {
  getAllBugReports,
  createBugReport,
  updateBugReport,
  deleteBugReport,
  type BugReport,
} from "../services/database";

const SEVERITIES = ["low", "medium", "high", "critical"] as const;
const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
const SEVERITY_COLORS: Record<string, string> = {
  low: "var(--text-tertiary)",
  medium: "#FF9500",
  high: "#FF3B30",
  critical: "#FF2D55",
};
const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

export default function BugTracker() {
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [severity, setSeverity] = useState<BugReport["severity"]>("medium");

  const load = useCallback(async () => {
    setBugs(await getAllBugReports());
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleCreate() {
    if (!title.trim()) return;
    await createBugReport(title.trim(), desc.trim(), severity);
    setTitle("");
    setDesc("");
    setSeverity("medium");
    setShowForm(false);
    await load();
  }

  async function handleStatusChange(id: string, status: BugReport["status"]) {
    await updateBugReport(id, { status });
    await load();
  }

  async function handleDelete(id: string) {
    await deleteBugReport(id);
    await load();
  }

  const openCount = bugs.filter((b) => b.status === "open" || b.status === "in_progress").length;

  return (
    <div className="bug-tracker">
      <div className="bug-header">
        <h3 className="bug-title">
          Bug Tracker
          {openCount > 0 && <span className="bug-count">{openCount}</span>}
        </h3>
        <button className="btn btn-sm btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? "Cancel" : "+ Report Bug"}
        </button>
      </div>

      {showForm && (
        <div className="bug-form">
          <input
            className="field-input"
            placeholder="Bug title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            autoFocus
          />
          <textarea
            className="field-input"
            placeholder="Steps to reproduce, expected vs actual behavior..."
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            rows={3}
            style={{ resize: "vertical", fontFamily: "inherit" }}
          />
          <div className="bug-form-row">
            <div className="bug-severity-picker">
              {SEVERITIES.map((s) => (
                <button
                  key={s}
                  className={`bug-sev-btn ${severity === s ? "bug-sev-active" : ""}`}
                  style={{ "--sev-color": SEVERITY_COLORS[s] } as React.CSSProperties}
                  onClick={() => setSeverity(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <button className="btn btn-sm btn-primary" onClick={handleCreate} disabled={!title.trim()}>
              Submit
            </button>
          </div>
        </div>
      )}

      <div className="bug-list">
        {bugs.length === 0 && !showForm && (
          <div className="bug-empty">No bugs reported. That's great!</div>
        )}
        {bugs.map((bug) => (
          <div key={bug.id} className={`bug-item bug-status-${bug.status}`}>
            <div className="bug-item-header">
              <span className="bug-sev-dot" style={{ background: SEVERITY_COLORS[bug.severity] }} />
              <span className="bug-item-title">{bug.title}</span>
              <select
                className="bug-status-select"
                value={bug.status}
                onChange={(e) => handleStatusChange(bug.id, e.target.value as BugReport["status"])}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
              <button className="bug-delete" onClick={() => handleDelete(bug.id)}>&times;</button>
            </div>
            {bug.description && (
              <p className="bug-item-desc">{bug.description}</p>
            )}
            <div className="bug-item-meta">
              {new Date(bug.createdAt).toLocaleDateString("en", { month: "short", day: "numeric" })}
              {" "}&middot;{" "}{bug.severity}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
