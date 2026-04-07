import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import type { Project } from "../types/models";
import {
  getAllProjects,
  getAgendaItems,
  createAgendaItem,
  updateAgendaItem,
  deleteAgendaItem,
  getWeekKey,
  type AgendaItem,
} from "../services/database";

export default function AgendaPanel() {
  const currentWeek = getWeekKey();
  const [weekKey, setWeekKey] = useState(currentWeek);
  const [items, setItems] = useState<AgendaItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [newText, setNewText] = useState("");
  const [newProjectId, setNewProjectId] = useState<string | null>(null);
  const [filterProjectId, setFilterProjectId] = useState<string | "all">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [agendaItems, projs] = await Promise.all([
      getAgendaItems(weekKey),
      getAllProjects(),
    ]);
    setItems(agendaItems);
    setProjects(projs);
  }, [weekKey]);

  useEffect(() => { load(); }, [load]);

  // Filter items by project
  const filteredItems = useMemo(() => {
    if (filterProjectId === "all") return items;
    if (filterProjectId === "none") return items.filter((i) => !i.projectId);
    return items.filter((i) => i.projectId === filterProjectId);
  }, [items, filterProjectId]);

  const doneCount = filteredItems.filter((i) => i.done).length;
  const totalCount = filteredItems.length;

  // Group by project
  const grouped = useMemo(() => {
    const groups = new Map<string | null, AgendaItem[]>();
    for (const item of filteredItems) {
      const key = item.projectId;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(item);
    }
    // Sort: items with project first (alphabetically), then unassigned
    const entries = [...groups.entries()].sort((a, b) => {
      if (a[0] === null) return 1;
      if (b[0] === null) return -1;
      const pa = projects.find((p) => p.id === a[0]);
      const pb = projects.find((p) => p.id === b[0]);
      return (pa?.name ?? "").localeCompare(pb?.name ?? "");
    });
    return entries;
  }, [filteredItems, projects]);

  async function handleAdd() {
    if (!newText.trim()) return;
    await createAgendaItem(newText.trim(), weekKey, newProjectId);
    setNewText("");
    await load();
    inputRef.current?.focus();
  }

  async function handleToggle(id: string, done: boolean) {
    await updateAgendaItem(id, { done: !done });
    await load();
  }

  async function handleDelete(id: string) {
    await deleteAgendaItem(id);
    await load();
  }

  async function handleEditSave(id: string, text: string) {
    if (!text.trim()) {
      await deleteAgendaItem(id);
    } else {
      await updateAgendaItem(id, { text: text.trim() });
    }
    setEditingId(null);
    await load();
  }

  async function handleChangeProject(id: string, projectId: string | null) {
    await updateAgendaItem(id, { projectId });
    await load();
  }

  function shiftWeek(delta: number) {
    const parts = weekKey.match(/(\d{4})-W(\d{2})/);
    if (!parts) return;
    const d = new Date(+parts[1], 0, 1 + (+parts[2] - 1) * 7);
    d.setDate(d.getDate() + delta * 7);
    setWeekKey(getWeekKey(d));
  }

  const isCurrentWeek = weekKey === currentWeek;

  function renderItem(item: AgendaItem) {
    return (
      <div key={item.id} className={`agenda-item ${item.done ? "agenda-done" : ""}`}>
        <button
          className={`agenda-check ${item.done ? "agenda-checked" : ""}`}
          onClick={() => handleToggle(item.id, item.done)}
        >
          {item.done ? "\u2713" : ""}
        </button>
        {editingId === item.id ? (
          <input
            className="agenda-edit-input"
            defaultValue={item.text}
            autoFocus
            onBlur={(e) => handleEditSave(item.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") setEditingId(null);
            }}
          />
        ) : (
          <span
            className="agenda-text"
            onDoubleClick={() => setEditingId(item.id)}
          >
            {item.text}
          </span>
        )}
        {/* Project badge (context menu to change) */}
        <select
          className="agenda-proj-select"
          value={item.projectId ?? ""}
          onChange={(e) => handleChangeProject(item.id, e.target.value || null)}
          onClick={(e) => e.stopPropagation()}
          title="Assign to project"
        >
          <option value="">-</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <button
          className="agenda-delete"
          onClick={() => handleDelete(item.id)}
        >
          &times;
        </button>
      </div>
    );
  }

  return (
    <div className="dash-panel agenda-panel">
      {/* Header */}
      <div className="agenda-header">
        <h4 className="dash-panel-title" style={{ margin: 0 }}>
          Agenda
          {totalCount > 0 && (
            <span className="dash-panel-badge">{doneCount}/{totalCount}</span>
          )}
        </h4>
        <div className="agenda-nav">
          <button className="agenda-nav-btn" onClick={() => shiftWeek(-1)}>&lsaquo;</button>
          <span
            className={`agenda-week-label ${isCurrentWeek ? "agenda-current" : ""}`}
            onClick={() => setWeekKey(currentWeek)}
            title="Go to current week"
          >
            {isCurrentWeek ? "This Week" : weekKey}
          </span>
          <button className="agenda-nav-btn" onClick={() => shiftWeek(1)}>&rsaquo;</button>
        </div>
      </div>

      {/* Project filter */}
      {projects.length > 0 && (
        <div className="agenda-filter">
          <button
            className={`agenda-filter-btn ${filterProjectId === "all" ? "active" : ""}`}
            onClick={() => setFilterProjectId("all")}
          >
            All
          </button>
          {projects.map((p) => {
            const count = items.filter((i) => i.projectId === p.id).length;
            if (count === 0 && filterProjectId !== p.id) return null;
            return (
              <button
                key={p.id}
                className={`agenda-filter-btn ${filterProjectId === p.id ? "active" : ""}`}
                onClick={() => setFilterProjectId(filterProjectId === p.id ? "all" : p.id)}
              >
                <span className="project-dot" style={{ background: p.colorHex }} />
                {p.name}
                <span className="agenda-filter-count">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Progress bar */}
      {totalCount > 0 && (
        <div className="agenda-progress">
          <div
            className="agenda-progress-fill"
            style={{ width: `${(doneCount / totalCount) * 100}%` }}
          />
        </div>
      )}

      {/* Items grouped by project */}
      <div className="agenda-list">
        {filterProjectId === "all" && grouped.length > 1
          ? grouped.map(([projId, groupItems]) => {
              const proj = projId ? projects.find((p) => p.id === projId) : null;
              return (
                <div key={projId ?? "none"} className="agenda-group">
                  <div className="agenda-group-label">
                    {proj ? (
                      <>
                        <span className="project-dot" style={{ background: proj.colorHex }} />
                        {proj.name}
                      </>
                    ) : (
                      <span style={{ color: "var(--text-tertiary)" }}>No project</span>
                    )}
                  </div>
                  {groupItems.map(renderItem)}
                </div>
              );
            })
          : filteredItems.map(renderItem)
        }
      </div>

      {filteredItems.length === 0 && items.length > 0 && (
        <div className="agenda-empty">No tasks for this filter</div>
      )}

      {items.length === 0 && (
        <div className="agenda-empty">No tasks this week. Add one below.</div>
      )}

      {/* Add new */}
      <div className="agenda-add">
        {projects.length > 0 && (
          <select
            className="agenda-add-project"
            value={newProjectId ?? ""}
            onChange={(e) => setNewProjectId(e.target.value || null)}
          >
            <option value="">No project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
        <input
          ref={inputRef}
          className="agenda-add-input"
          placeholder="Add task..."
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        {newText.trim() && (
          <button className="agenda-add-btn" onClick={handleAdd}>+</button>
        )}
      </div>
    </div>
  );
}
