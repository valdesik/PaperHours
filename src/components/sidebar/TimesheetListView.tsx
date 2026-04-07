import { createPortal } from "react-dom";
import { useState, useEffect, useCallback, useMemo } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import type { Project, Timesheet } from "../../types/models";
import { useI18n } from "../../i18n";
import {
  getAllTimesheets,
  getAllProjects,
  createTimesheet,
  deleteTimesheet,
  duplicateTimesheet,
  getTimesheetTotalHours,
  toggleTimesheetPin,
} from "../../services/database";
import ProjectListView from "./ProjectListView";
import { formatHours as fmtH } from "../../services/formatHours";

interface Props {
  selectedId: string | null;
  onSelect: (id: string) => void;
  refreshTrigger: number;
  onDataChanged: () => void;
}

export default function TimesheetListView({
  selectedId,
  onSelect,
  refreshTrigger,
  onDataChanged,
}: Props) {
  const t = useI18n();
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [hours, setHours] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [showProjectManager, setShowProjectManager] = useState(false);
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    id: string;
  } | null>(null);

  const load = useCallback(async () => {
    const [tsList, projList] = await Promise.all([
      getAllTimesheets(),
      getAllProjects(),
    ]);
    setTimesheets(tsList);
    setProjects(projList);

    const h: Record<string, number> = {};
    for (const ts of tsList) {
      h[ts.id] = await getTimesheetTotalHours(ts.id);
    }
    setHours(h);
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTrigger]);

  useEffect(() => {
    const handler = () => setContextMenu(null);
    window.addEventListener("click", handler);
    return () => window.removeEventListener("click", handler);
  }, []);

  // Count timesheets per project
  const projectCounts = useMemo(() => {
    const counts: Record<string, number> = { unassigned: 0 };
    for (const ts of timesheets) {
      if (ts.projectId) {
        counts[ts.projectId] = (counts[ts.projectId] ?? 0) + 1;
      } else {
        counts.unassigned++;
      }
    }
    return counts;
  }, [timesheets]);

  async function handleNew() {
    const lastPerson = localStorage.getItem("lastPersonName") ?? "";
    const lastPosition = localStorage.getItem("lastPosition") ?? "";
    const lastLogo = localStorage.getItem("lastLogoData") ?? null;

    const ts = await createTimesheet({
      personName: lastPerson,
      position: lastPosition,
      logoData: lastLogo,
    });
    await load();
    onSelect(ts.id);
    onDataChanged();
  }

  async function handleDelete(id: string) {
    const yes = await ask(t.deleteTimesheetConfirm, {
      title: t.confirm,
      kind: "warning",
    });
    if (!yes) return;
    await deleteTimesheet(id);
    if (selectedId === id) onSelect("");
    await load();
    onDataChanged();
  }

  async function handleDuplicate(id: string) {
    const ts = await duplicateTimesheet(id);
    if (ts) {
      await load();
      onSelect(ts.id);
      onDataChanged();
    }
  }

  async function handleTogglePin(id: string) {
    await toggleTimesheetPin(id);
    await load();
  }

  const filtered = timesheets.filter((ts) => {
    const matchesSearch =
      !search ||
      ts.personName.toLowerCase().includes(search.toLowerCase()) ||
      ts.fileName.toLowerCase().includes(search.toLowerCase()) ||
      ts.position.toLowerCase().includes(search.toLowerCase());

    const matchesProject =
      projectFilter === null ||
      (projectFilter === "unassigned"
        ? ts.projectId === null
        : ts.projectId === projectFilter);

    return matchesSearch && matchesProject;
  }).sort((a, b) => (a.pinned === b.pinned ? 0 : a.pinned ? -1 : 1));

  // Keyboard nav: arrow up/down to switch timesheets
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      const ids = filtered.map((ts) => ts.id);
      if (ids.length === 0) return;
      const idx = selectedId ? ids.indexOf(selectedId) : -1;
      if (e.key === "ArrowDown") {
        onSelect(ids[Math.min(idx + 1, ids.length - 1)]);
      } else {
        onSelect(ids[Math.max(idx - 1, 0)]);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtered, selectedId, onSelect]);

  function formatPeriod(ts: Timesheet): string {
    if (!ts.periodFrom && !ts.periodTo) return ts.personName || ts.fileName || t.untitled;
    const from = ts.periodFrom ? new Date(ts.periodFrom) : null;
    const to = ts.periodTo ? new Date(ts.periodTo) : null;
    if (from && to) {
      if (from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()) {
        return from.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      }
      const fmtFrom = from.toLocaleDateString(undefined, { day: "numeric", month: "short" });
      const fmtTo = to.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
      return `${fmtFrom} – ${fmtTo}`;
    }
    if (from) return from.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    return ts.personName || ts.fileName || t.untitled;
  }

  return (
    <>
      <div className="sidebar-header">
        <input
          className="search-input"
          placeholder={t.searchTimesheets}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="sidebar-actions" style={{ marginTop: 6 }}>
          <button
            className="btn btn-sm btn-primary"
            style={{ flex: 1 }}
            onClick={handleNew}
          >
            {t.newTimesheet}
          </button>
        </div>
      </div>

      {/* Project filter list */}
      <div className="sidebar-projects">
        <div
          className="sidebar-projects-header"
          onClick={() => setProjectsExpanded((v) => !v)}
        >
          <span className="sidebar-projects-chevron">
            {projectsExpanded ? "\u25BC" : "\u25B6"}
          </span>
          <span className="sidebar-projects-title">{t.projects}</span>
          <button
            className="sidebar-projects-manage"
            onClick={(e) => {
              e.stopPropagation();
              setShowProjectManager(true);
            }}
            title={t.manageProjects}
          >
            &hellip;
          </button>
        </div>

        {projectsExpanded && (
          <div className="sidebar-projects-list">
            {/* All */}
            <div
              className={`sidebar-project-item ${projectFilter === null ? "active" : ""}`}
              onClick={() => setProjectFilter(null)}
            >
              <span className="sidebar-project-icon">&#9679;</span>
              <span className="sidebar-project-label">{t.all}</span>
              <span className="sidebar-project-count">
                {timesheets.length}
              </span>
            </div>

            {/* Per project */}
            {projects.map((p) => (
              <div
                key={p.id}
                className={`sidebar-project-item ${projectFilter === p.id ? "active" : ""}`}
                onClick={() =>
                  setProjectFilter(projectFilter === p.id ? null : p.id)
                }
              >
                <span
                  className="sidebar-project-icon"
                  style={{ color: p.colorHex }}
                >
                  &#9679;
                </span>
                <span className="sidebar-project-label">{p.name}</span>
                <span className="sidebar-project-count">
                  {projectCounts[p.id] ?? 0}
                </span>
              </div>
            ))}

            {/* Unassigned */}
            {projectCounts.unassigned > 0 && (
              <div
                className={`sidebar-project-item ${projectFilter === "unassigned" ? "active" : ""}`}
                onClick={() =>
                  setProjectFilter(
                    projectFilter === "unassigned" ? null : "unassigned"
                  )
                }
              >
                <span
                  className="sidebar-project-icon"
                  style={{ color: "var(--text-tertiary)" }}
                >
                  &#9675;
                </span>
                <span className="sidebar-project-label">{t.unassigned}</span>
                <span className="sidebar-project-count">
                  {projectCounts.unassigned}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Timesheet list */}
      <div className="sidebar-list">
        {filtered.map((ts) => {
          const proj = projects.find((p) => p.id === ts.projectId);
          return (
            <div
              key={ts.id}
              className={`timesheet-row ${selectedId === ts.id ? "active" : ""}${ts.pinned ? " ts-pinned" : ""}`}
              onClick={() => onSelect(ts.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextMenu({ x: e.clientX, y: e.clientY, id: ts.id });
              }}
            >
              <div className="ts-name">
                {proj && (
                  <span
                    className="project-dot"
                    style={{ background: proj.colorHex }}
                  />
                )}
                {formatPeriod(ts)}
                {ts.status && ts.status !== "draft" && (
                  <span className={`ts-status ts-status-${ts.status}`}>
                    {ts.status}
                  </span>
                )}
              </div>
              <div className="ts-meta">
                {proj ? proj.name : t.unassigned} &middot;{" "}
                {fmtH(hours[ts.id] ?? 0)}h
                <button
                  className="ts-pin"
                  title={ts.pinned ? "Unpin" : "Pin"}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTogglePin(ts.id);
                  }}
                >
                  {ts.pinned ? "\u{1F4CC}" : "\u{1F4CC}"}
                </button>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div
            style={{
              padding: 20,
              textAlign: "center",
              color: "var(--text-secondary)",
            }}
          >
            {t.noTimesheetsFound}
          </div>
        )}
      </div>

      {contextMenu && createPortal(
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button
            className="context-menu-item"
            onClick={() => {
              handleTogglePin(contextMenu.id);
              setContextMenu(null);
            }}
          >
            {timesheets.find((ts) => ts.id === contextMenu.id)?.pinned
              ? "Unpin"
              : "Pin"}
          </button>
          <button
            className="context-menu-item"
            onClick={() => {
              handleDuplicate(contextMenu.id);
              setContextMenu(null);
            }}
          >
            {t.duplicate}
          </button>
          <button
            className="context-menu-item danger"
            onClick={() => {
              handleDelete(contextMenu.id);
              setContextMenu(null);
            }}
          >
            {t.delete_}
          </button>
        </div>,
        document.body
      )}

      {showProjectManager && (
        <ProjectListView
          onClose={() => setShowProjectManager(false)}
          onChanged={() => {
            load();
            onDataChanged();
          }}
        />
      )}
    </>
  );
}
