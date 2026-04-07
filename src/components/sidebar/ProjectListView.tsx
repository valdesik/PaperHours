import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ask } from "@tauri-apps/plugin-dialog";
import type { Project } from "../../types/models";
import { CURRENCIES, getCurrencySymbol } from "../../types/models";
import { useI18n } from "../../i18n";
import {
  getAllProjects,
  createProject,
  updateProject,
  deleteProject,
  getProjectTimesheetCount,
} from "../../services/database";

const PRESET_COLORS = [
  "#007AFF",
  "#34C759",
  "#FF9500",
  "#FF3B30",
  "#AF52DE",
  "#FF2D55",
  "#5AC8FA",
  "#FFCC00",
];

interface Props {
  onClose: () => void;
  onChanged: () => void;
}

export default function ProjectListView({ onClose, onChanged }: Props) {
  const t = useI18n();
  const [projects, setProjects] = useState<(Project & { count: number })[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#007AFF");
  const [editRate, setEditRate] = useState(0);
  const [editCurrency, setEditCurrency] = useState("USD");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadProjects();
    requestAnimationFrame(() => setVisible(true));
  }, []);

  async function loadProjects() {
    const projs = await getAllProjects();
    const withCounts = await Promise.all(
      projs.map(async (p) => ({
        ...p,
        count: await getProjectTimesheetCount(p.id),
      }))
    );
    setProjects(withCounts);
  }

  function handleClose() {
    setVisible(false);
    setTimeout(onClose, 200);
  }

  async function handleCreate() {
    if (!newName.trim()) return;
    await createProject(newName.trim(), newColor);
    setNewName("");
    setNewColor(PRESET_COLORS[0]);
    setShowAddForm(false);
    await loadProjects();
    onChanged();
  }

  async function handleSave(id: string) {
    await updateProject(id, editName, editColor, editRate, editCurrency);
    setEditingId(null);
    await loadProjects();
    onChanged();
  }

  async function handleDelete(id: string) {
    const proj = projects.find((p) => p.id === id);
    const count = proj?.count ?? 0;
    const msg =
      count > 0
        ? `Delete "${proj?.name}"? ${count} timesheet(s) will be unassigned.`
        : `Delete "${proj?.name}"?`;
    const yes = await ask(msg, { title: t.deleteProject, kind: "warning" });
    if (!yes) return;
    await deleteProject(id);
    await loadProjects();
    onChanged();
  }

  return createPortal(
    <div
      className={`pm-overlay ${visible ? "pm-visible" : ""}`}
      onClick={handleClose}
    >
      <div className="pm-sheet" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="pm-header">
          <h3 className="pm-title">{t.projects}</h3>
          <button className="pm-close-btn" onClick={handleClose}>
            &times;
          </button>
        </div>

        {/* List */}
        <div className="pm-list">
          {projects.map((p) => (
            <div key={p.id} className="pm-row">
              {editingId === p.id ? (
                <div className="pm-edit-form">
                  <div className="pm-color-row">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        className={`pm-color-btn ${editColor === c ? "pm-color-active" : ""}`}
                        style={{ background: c }}
                        onClick={() => setEditColor(c)}
                      />
                    ))}
                  </div>
                  <div className="pm-edit-actions">
                    <input
                      className="field-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSave(p.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      autoFocus
                      placeholder={t.name}
                      style={{ flex: 1 }}
                    />
                    <select
                      className="field-select"
                      value={editCurrency}
                      onChange={(e) => setEditCurrency(e.target.value)}
                      style={{ width: 55, fontSize: 11 }}
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>{c.symbol}</option>
                      ))}
                    </select>
                    <input
                      className="field-input"
                      type="number"
                      min="0"
                      step="0.01"
                      value={editRate || ""}
                      onChange={(e) => setEditRate(parseFloat(e.target.value) || 0)}
                      placeholder="Rate/h"
                      style={{ width: 60 }}
                      title="Hourly rate (optional)"
                    />
                    <button className="btn btn-sm btn-primary" style={{ minWidth: 54 }} onClick={() => handleSave(p.id)}>
                      {t.save}
                    </button>
                    <button className="btn btn-sm" style={{ minWidth: 54 }} onClick={() => setEditingId(null)}>
                      {t.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="pm-row-content"
                  onClick={() => {
                    setEditingId(p.id);
                    setEditName(p.name);
                    setEditColor(p.colorHex);
                    setEditRate(p.hourlyRate);
                    setEditCurrency(p.currency || "USD");
                  }}
                >
                  <div className="pm-dot" style={{ background: p.colorHex }} />
                  <span className="pm-name">{p.name}</span>
                  {p.hourlyRate > 0 && (
                    <span className="pm-rate">{getCurrencySymbol(p.currency || "USD")}{p.hourlyRate}/h</span>
                  )}
                  <span className="pm-count">
                    {p.count} {p.count === 1 ? t.timesheet : t.timesheets}
                  </span>
                  <button
                    className="pm-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(p.id);
                    }}
                  >
                    &times;
                  </button>
                </div>
              )}
            </div>
          ))}

          {projects.length === 0 && !showAddForm && (
            <div className="pm-empty">{t.noProjectsYet}</div>
          )}
        </div>

        {/* Divider + Add button */}
        <div className="pm-add-divider" />
        {showAddForm ? (
          <div className="pm-add-form">
            <div className="pm-add-input-row">
              <div className="pm-add-dot" style={{ background: newColor }} />
              <input
                ref={inputRef}
                className="pm-add-input"
                placeholder={t.projectName}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                  if (e.key === "Escape") {
                    setShowAddForm(false);
                    setNewName("");
                    setNewColor(PRESET_COLORS[0]);
                  }
                }}
                autoFocus
              />
              <button
                className="pm-add-cancel"
                onClick={() => {
                  setShowAddForm(false);
                  setNewName("");
                  setNewColor(PRESET_COLORS[0]);
                }}
              >
                &times;
              </button>
            </div>
            <div className="pm-add-colors">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  className={`pm-add-color ${newColor === c ? "pm-add-color-active" : ""}`}
                  style={{ background: c }}
                  onClick={() => setNewColor(c)}
                />
              ))}
            </div>
            <button
              className="pm-add-submit"
              onClick={handleCreate}
              disabled={!newName.trim()}
            >
              {t.createProject}
            </button>
          </div>
        ) : (
          <div className="pm-add-btn-row">
            <button
              className="pm-add-btn"
              onClick={() => {
                setShowAddForm(true);
                setTimeout(() => inputRef.current?.focus(), 50);
              }}
            >
              {t.addProject}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
