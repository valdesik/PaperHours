import { useState, useEffect, useCallback, useMemo } from "react";
import type { Project } from "../../types/models";
import { getAllProjects, getKanbanTasks, type KanbanTask, KANBAN_COLUMNS } from "../../services/database";
import { useI18n } from "../../i18n";

interface Props {
  filterProject: string | null;
  onFilterProject: (id: string | null) => void;
  filterPriority: string | null;
  onFilterPriority: (p: string | null) => void;
}

export default function TasksSidebarView({ filterProject, onFilterProject, filterPriority, onFilterPriority }: Props) {
  const t = useI18n();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<KanbanTask[]>([]);

  const load = useCallback(async () => {
    const [projs, allTasks] = await Promise.all([getAllProjects(), getKanbanTasks()]);
    setProjects(projs);
    setTasks(allTasks);
  }, []);

  useEffect(() => { load(); }, [load]);

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const col of KANBAN_COLUMNS) map[col.id] = 0;
    for (const task of tasks) map[task.status] = (map[task.status] ?? 0) + 1;
    return map;
  }, [tasks]);

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((tk) => tk.status === "done").length;

  return (
    <div className="home-sidebar">
      {/* Summary */}
      <div className="home-sidebar-section">
        <h5 className="home-sidebar-title">{t.summary}</h5>
        <div style={{ padding: "0 10px 8px", display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
            <span style={{ color: "var(--text-secondary)" }}>{t.total}</span>
            <span style={{ fontWeight: 600 }}>{totalTasks}</span>
          </div>
          {totalTasks > 0 && (
            <div className="goal-bar" style={{ height: 6 }}>
              <div className="goal-bar-fill" style={{ width: `${(doneTasks / totalTasks) * 100}%`, background: "var(--success)" }} />
            </div>
          )}
          {KANBAN_COLUMNS.map((col) => (
            <div key={col.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-tertiary)" }}>
              <span>{col.label}</span>
              <span>{statusCounts[col.id] ?? 0}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Project filter */}
      {projects.length > 0 && (
        <div className="home-sidebar-section">
          <h5 className="home-sidebar-title">{t.projects}</h5>
          <div style={{ padding: "0 4px" }}>
            <button
              className={`cal-sb-filter ${filterProject === null ? "cal-sb-filter-active" : ""}`}
              onClick={() => onFilterProject(null)}
            >
              {t.all}
            </button>
            {projects.map((p) => (
              <button
                key={p.id}
                className={`cal-sb-filter ${filterProject === p.id ? "cal-sb-filter-active" : ""}`}
                onClick={() => onFilterProject(filterProject === p.id ? null : p.id)}
              >
                <span className="cal-sb-filter-dot" style={{ background: p.colorHex }} />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Priority filter */}
      <div className="home-sidebar-section">
        <h5 className="home-sidebar-title">Priority</h5>
        <div style={{ padding: "0 4px" }}>
          <button
            className={`cal-sb-filter ${filterPriority === null ? "cal-sb-filter-active" : ""}`}
            onClick={() => onFilterPriority(null)}
          >
            {t.all}
          </button>
          {["urgent", "high", "medium", "low"].map((p) => (
            <button
              key={p}
              className={`cal-sb-filter ${filterPriority === p ? "cal-sb-filter-active" : ""}`}
              onClick={() => onFilterPriority(filterPriority === p ? null : p)}
              style={{ textTransform: "capitalize" }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
