import { useState, useEffect, useCallback } from "react";
import {
  getAllFavorites,
  createFavorite,
  deleteFavorite,
  getAllProjects,
} from "../../services/database";
import type { Favorite, Project } from "../../types/models";

interface Props {
  onAddEntry: (description: string, hours: number, projectId: string | null) => void;
}

export default function FavoritesPanel({ onAddEntry }: Props) {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newDesc, setNewDesc] = useState("");
  const [newHours, setNewHours] = useState("");
  const [newProjectId, setNewProjectId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [favs, projs] = await Promise.all([getAllFavorites(), getAllProjects()]);
    setFavorites(favs);
    setProjects(projs);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function projectColor(id: string | null): string {
    if (!id) return "var(--text-tertiary)";
    const p = projects.find((proj) => proj.id === id);
    return p?.colorHex ?? "var(--text-tertiary)";
  }

  function projectName(id: string | null): string {
    if (!id) return "";
    const p = projects.find((proj) => proj.id === id);
    return p?.name ?? "";
  }

  async function handleAdd() {
    const desc = newDesc.trim();
    const hours = parseFloat(newHours) || 0;
    if (!desc) return;
    await createFavorite(desc, hours, newProjectId);
    setNewDesc("");
    setNewHours("");
    setNewProjectId(null);
    setShowAdd(false);
    await load();
  }

  async function handleDelete(id: string) {
    await deleteFavorite(id);
    await load();
  }

  return (
    <div className="fav-panel">
      <div className="fav-header">
        <span className="fav-title">Favorites</span>
        <div style={{ flex: 1 }} />
        <button
          className="btn btn-sm"
          onClick={() => setShowAdd((v) => !v)}
        >
          {showAdd ? "Cancel" : "+ Add"}
        </button>
      </div>

      {showAdd && (
        <div className="fav-add-form">
          <input
            className="input fav-add-input"
            placeholder="Description"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <input
            className="input fav-add-hours"
            type="number"
            step="0.25"
            min="0"
            placeholder="Hours"
            value={newHours}
            onChange={(e) => setNewHours(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <select
            className="input fav-add-project"
            value={newProjectId ?? ""}
            onChange={(e) => setNewProjectId(e.target.value || null)}
          >
            <option value="">No project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button className="btn btn-sm btn-primary" onClick={handleAdd}>
            Save
          </button>
        </div>
      )}

      {favorites.length === 0 && !showAdd && (
        <div className="fav-empty">No favorites yet. Click "+ Add" to save one.</div>
      )}

      <div className="fav-list">
        {favorites.map((fav) => (
          <div
            key={fav.id}
            className="fav-item"
            onClick={() => onAddEntry(fav.description, fav.hours, fav.projectId)}
          >
            {fav.projectId && (
              <span
                className="fav-dot"
                style={{ background: projectColor(fav.projectId) }}
                title={projectName(fav.projectId)}
              />
            )}
            <span className="fav-desc">{fav.description}</span>
            <span className="fav-hours">{fav.hours}h</span>
            <button
              className="fav-delete"
              title="Remove favorite"
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(fav.id);
              }}
            >
              &times;
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
