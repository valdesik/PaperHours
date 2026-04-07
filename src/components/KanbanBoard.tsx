import { useState, useEffect, useCallback, useMemo } from "react";
import type { Project } from "../types/models";
import {
  getAllProjects,
  getKanbanTasks,
  createKanbanTask,
  updateKanbanTask,
  deleteKanbanTask,
  KANBAN_COLUMNS,
  type KanbanTask,
  type KanbanStatus,
  type KanbanPriority,
} from "../services/database";
import { resolveUrl, detectUrl } from "../services/urlResolver";

const PRIORITY_COLORS: Record<KanbanPriority, string> = {
  low: "var(--text-tertiary)",
  medium: "var(--accent)",
  high: "var(--warning)",
  urgent: "var(--danger)",
};

const PRIORITY_LABELS: Record<KanbanPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export default function KanbanBoard({ onGoSettings }: { onGoSettings?: (section: string) => void }) {
  const [tasks, setTasks] = useState<KanbanTask[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [filterProject, setFilterProject] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<KanbanTask | null>(null);
  const [addingTo, setAddingTo] = useState<KanbanStatus | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [dragTask, setDragTask] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);

  const load = useCallback(async () => {
    const [t, p] = await Promise.all([getKanbanTasks(), getAllProjects()]);
    setTasks(t);
    setProjects(p);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() =>
    filterProject ? tasks.filter((t) => t.projectId === filterProject) : tasks,
    [tasks, filterProject]
  );

  const columns = KANBAN_COLUMNS.filter((c) => c.id !== "archived");

  function getColumnTasks(status: KanbanStatus) {
    return filtered.filter((t) => t.status === status).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async function handleAdd(status: KanbanStatus) {
    if (!newTitle.trim()) return;
    const input = newTitle.trim();

    const url = detectUrl(input);
    if (url && url === input) {
      // Detect which service this URL belongs to
      const isLinear = url.includes("linear.app");
      const isGithub = url.includes("github.com");
      const isJira = url.includes("atlassian.net");
      const { loadIntegrationConfig } = await import("../services/integrations");
      const integConfig = loadIntegrationConfig();

      const service = isLinear ? "Linear" : isGithub ? "GitHub" : isJira ? "Jira" : null;
      // For URL resolve, only API key matters (not the full enabled toggle)
      const hasKey = isLinear ? !!integConfig.linear.apiKey : isGithub ? !!integConfig.github.token : isJira ? !!integConfig.jira.apiToken : false;

      // If service detected but not connected — offer to connect
      if (service && !hasKey) {
        const connect = window.confirm(`This looks like a ${service} link. Add your ${service} API key in Settings → Integrations to auto-resolve task titles.\n\nClick Cancel to add the URL as-is.`);
        if (connect) {
          onGoSettings?.("integrations");
          return;
        }
      }

      // Try to resolve if integration is enabled
      if (hasKey) {
        setResolving(true);
        try {
          const resolved = await resolveUrl(url);
          await createKanbanTask({
            title: resolved?.title ?? url,
            description: url,
            status,
            projectId: filterProject,
          });
        } catch {
          await createKanbanTask({ title: url, description: url, status, projectId: filterProject });
        }
        setResolving(false);
      } else {
        // No integration — just add URL as title
        await createKanbanTask({ title: url, description: url, status, projectId: filterProject });
      }
    } else {
      await createKanbanTask({ title: input, status, projectId: filterProject });
    }

    setNewTitle("");
    setAddingTo(null);
    await load();
  }

  async function handleDrop(taskId: string, newStatus: KanbanStatus) {
    await updateKanbanTask(taskId, { status: newStatus });
    setDragTask(null);
    await load();
  }

  async function handleDelete(id: string) {
    await deleteKanbanTask(id);
    setEditingTask(null);
    await load();
  }

  async function handleSaveEdit() {
    if (!editingTask) return;
    await updateKanbanTask(editingTask.id, {
      title: editingTask.title,
      description: editingTask.description,
      priority: editingTask.priority,
      projectId: editingTask.projectId,
      dueDate: editingTask.dueDate,
    });
    setEditingTask(null);
    await load();
  }

  function getProject(id: string | null) {
    return id ? projects.find((p) => p.id === id) : null;
  }

  const totalByStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of KANBAN_COLUMNS) counts[c.id] = filtered.filter((t) => t.status === c.id).length;
    return counts;
  }, [filtered]);

  return (
    <div className="kanban">
      {/* Header */}
      <div className="kanban-header">
        <h2 className="kanban-title">Tasks</h2>
        <div className="kanban-filters">
          <button className={`report-pill ${!filterProject ? "report-pill-active" : ""}`} onClick={() => setFilterProject(null)}>All</button>
          {projects.map((p) => (
            <button key={p.id} className={`report-pill ${filterProject === p.id ? "report-pill-active" : ""}`} onClick={() => setFilterProject(filterProject === p.id ? null : p.id)}>
              <span className="project-dot" style={{ background: p.colorHex }} />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Board */}
      <div className="kanban-board">
        {columns.map((col) => {
          const colTasks = getColumnTasks(col.id);
          return (
            <div
              key={col.id}
              className="kanban-col"
              onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("kanban-col-hover"); }}
              onDragLeave={(e) => e.currentTarget.classList.remove("kanban-col-hover")}
              onDrop={(e) => {
                e.currentTarget.classList.remove("kanban-col-hover");
                if (dragTask) handleDrop(dragTask, col.id);
              }}
            >
              <div className="kanban-col-header">
                <span className="kanban-col-title">{col.label}</span>
                <span className="kanban-col-count">{totalByStatus[col.id] ?? 0}</span>
              </div>

              <div className="kanban-col-body">
                {colTasks.map((task) => {
                  const proj = getProject(task.projectId);
                  return (
                    <div
                      key={task.id}
                      className="kanban-card"
                      draggable
                      onDragStart={() => setDragTask(task.id)}
                      onDragEnd={() => setDragTask(null)}
                      onClick={() => setEditingTask(task)}
                    >
                      <div className="kanban-card-top">
                        <span className="kanban-card-priority" style={{ background: PRIORITY_COLORS[task.priority] }} title={PRIORITY_LABELS[task.priority]} />
                        <span className="kanban-card-title">{task.title}</span>
                      </div>
                      {task.description && (() => {
                        const url = detectUrl(task.description);
                        return url ? (
                          <a href={url} className="kanban-card-link" onClick={(e) => e.stopPropagation()} target="_blank" rel="noreferrer">
                            {url.replace(/^https?:\/\//, "").substring(0, 40)}...
                          </a>
                        ) : (
                          <div className="kanban-card-desc">{task.description.substring(0, 80)}{task.description.length > 80 ? "..." : ""}</div>
                        );
                      })()}
                      <div className="kanban-card-footer">
                        {proj && (
                          <span className="kanban-card-project">
                            <span className="project-dot" style={{ background: proj.colorHex }} />
                            {proj.name}
                          </span>
                        )}
                        {task.dueDate && (
                          <span className={`kanban-card-due ${new Date(task.dueDate) < new Date() && task.status !== "done" ? "kanban-overdue" : ""}`}>
                            {new Date(task.dueDate).toLocaleDateString("en", { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Add task */}
                {addingTo === col.id ? (
                  <div className="kanban-add-form">
                    <input
                      className="kanban-add-input"
                      placeholder="Task title or paste URL..."
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleAdd(col.id); if (e.key === "Escape") setAddingTo(null); }}
                      autoFocus
                    />
                    <div style={{ display: "flex", gap: 4 }}>
                      <button className="btn btn-sm btn-primary" onClick={() => handleAdd(col.id)} disabled={resolving}>{resolving ? "..." : "Add"}</button>
                      <button className="btn btn-sm" onClick={() => setAddingTo(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button className="kanban-add-btn" onClick={() => { setAddingTo(col.id); setNewTitle(""); }}>
                    + Add task
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit modal */}
      {editingTask && (
        <div className="modal-overlay" onClick={() => setEditingTask(null)}>
          <div className="entry-popup" onClick={(e) => e.stopPropagation()}>
            <div className="entry-popup-header">
              <h3 className="entry-popup-title">Edit Task</h3>
              <button className="pm-close-btn" onClick={() => setEditingTask(null)}>&times;</button>
            </div>
            <div className="entry-popup-body">
              <div className="entry-popup-row">
                <label className="entry-popup-label">Title</label>
                <input className="field-input" value={editingTask.title} onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })} />
              </div>
              <div className="entry-popup-row">
                <label className="entry-popup-label">Description</label>
                <textarea className="field-input entry-popup-textarea" value={editingTask.description} onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })} rows={4} />
              </div>
              <div className="entry-popup-row">
                <label className="entry-popup-label">Status</label>
                <div className="segmented">
                  {KANBAN_COLUMNS.map((c) => (
                    <button key={c.id} className={`segmented-option ${editingTask.status === c.id ? "active" : ""}`} onClick={() => setEditingTask({ ...editingTask, status: c.id })} style={{ fontSize: 11 }}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="entry-popup-row">
                <label className="entry-popup-label">Priority</label>
                <div style={{ display: "flex", gap: 6 }}>
                  {(["low", "medium", "high", "urgent"] as KanbanPriority[]).map((p) => (
                    <button key={p} className={`report-pill ${editingTask.priority === p ? "report-pill-active" : ""}`} onClick={() => setEditingTask({ ...editingTask, priority: p })} style={{ borderColor: PRIORITY_COLORS[p] }}>
                      <span className="kanban-card-priority" style={{ background: PRIORITY_COLORS[p] }} />
                      {PRIORITY_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="entry-popup-row">
                <label className="entry-popup-label">Project</label>
                <select className="field-select" value={editingTask.projectId ?? ""} onChange={(e) => setEditingTask({ ...editingTask, projectId: e.target.value || null })}>
                  <option value="">No project</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="entry-popup-row">
                <label className="entry-popup-label">Due Date</label>
                <input type="date" className="field-input" value={editingTask.dueDate ?? ""} onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value || null })} style={{ width: 160 }} />
              </div>
            </div>
            <div className="entry-popup-footer">
              <button className="btn btn-danger btn-sm" onClick={() => handleDelete(editingTask.id)}>Delete</button>
              <div style={{ flex: 1 }} />
              <button className="btn" onClick={() => setEditingTask(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveEdit}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
