import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { TimeEntry } from "../../types/models";
import { formatHours } from "../../services/formatHours";
import { getEntryTags, type Tag } from "../../services/database";
import { useI18n } from "../../i18n";
import TagPicker from "./TagPicker";
import EntryEditPopup from "./EntryEditPopup";

type SortKey = "date" | "hours" | "descriptionText" | "manual";
type SortDir = "asc" | "desc";

interface Props {
  entries: TimeEntry[];
  onUpdateEntry: (id: string, data: Partial<TimeEntry>) => void;
  onDeleteEntry: (id: string) => void;
  onDeleteEntries: (ids: string[]) => void;
  onDuplicateEntry?: (id: string) => void;
  onReorder?: (orderedIds: string[]) => void;
  onBulkEdit?: (ids: string[], changes: Partial<TimeEntry>) => void;
  allDescriptions?: string[];
}

export default function TimeEntryTableView({
  entries,
  onUpdateEntry,
  onDeleteEntry,
  onDeleteEntries,
  onDuplicateEntry,
  onReorder,
  onBulkEdit,
  allDescriptions: allDescProp,
}: Props) {
  const t = useI18n();

  // Unique descriptions for autocomplete
  const allDescriptions = useMemo(() => {
    const set = new Set(allDescProp ?? []);
    for (const e of entries) {
      if (e.descriptionText.trim()) set.add(e.descriptionText);
    }
    return [...set].sort();
  }, [entries, allDescProp]);
  const [sortKey, setSortKey] = useState<SortKey>("manual");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; id: string } | null>(null);
  const [tagPickerState, setTagPickerState] = useState<{ entryId: string; rect: DOMRect } | null>(null);
  const [entryTags, setEntryTags] = useState<Map<string, Tag[]>>(new Map());
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkDate, setBulkDate] = useState("");
  const [bulkHours, setBulkHours] = useState("");
  const [bulkBillable, setBulkBillable] = useState<"" | "true" | "false">("");

  const loadTags = useCallback(async () => {
    const map = new Map<string, Tag[]>();
    for (const e of entries) {
      map.set(e.id, await getEntryTags(e.id));
    }
    setEntryTags(map);
  }, [entries]);

  useEffect(() => { loadTags(); }, [loadTags]);

  const sorted = useMemo(() => {
    if (sortKey === "manual") return entries;
    return [...entries].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") {
        cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
      } else if (sortKey === "hours") {
        cmp = a.hours - b.hours;
      } else {
        cmp = a.descriptionText.localeCompare(b.descriptionText);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [entries, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey && key !== "manual") {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function handleDragStart(id: string) {
    dragIdRef.current = id;
  }

  function handleDragOver(e: React.DragEvent, id: string) {
    e.preventDefault();
    if (dragIdRef.current && dragIdRef.current !== id) {
      setDragOverId(id);
    }
  }

  function handleDrop(targetId: string) {
    const fromId = dragIdRef.current;
    if (!fromId || fromId === targetId || !onReorder) return;
    const ids = sorted.map((e) => e.id);
    const fromIdx = ids.indexOf(fromId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, fromId);
    onReorder(ids);
    setSortKey("manual");
    dragIdRef.current = null;
    setDragOverId(null);
  }

  function handleDragEnd() {
    dragIdRef.current = null;
    setDragOverId(null);
  }

  function toggleSelect(id: string, e: React.MouseEvent) {
    setSelectedIds((prev) => {
      if (e.metaKey || e.ctrlKey) {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }
      if (prev.has(id) && prev.size === 1) return new Set();
      return new Set([id]);
    });
  }

  async function handleBatchDelete() {
    if (selectedIds.size === 0) return;
    const yes = await ask(`${t.deleteSelected} ${selectedIds.size}?`, { title: t.confirm, kind: "warning" });
    if (!yes) return;
    onDeleteEntries(Array.from(selectedIds));
    setSelectedIds(new Set());
  }


  function handleBulkEditApply() {
    if (!onBulkEdit || selectedIds.size === 0) return;
    const changes: Partial<TimeEntry> = {};
    if (bulkDate) changes.date = new Date(bulkDate).toISOString();
    if (bulkHours) {
      const h = parseFloat(bulkHours.replace(",", "."));
      if (!isNaN(h)) changes.hours = h;
    }
    if (bulkBillable === "true") changes.billable = true;
    else if (bulkBillable === "false") changes.billable = false;
    if (Object.keys(changes).length === 0) return;
    onBulkEdit(Array.from(selectedIds), changes);
    setBulkEditOpen(false);
    setBulkDate("");
    setBulkHours("");
    setBulkBillable("");
    setSelectedIds(new Set());
  }

  function formatDateDisplay(iso: string): string {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}.${mm}.${d.getFullYear()}`;
  }

  const sortIndicator = (key: SortKey) => {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " \u25B2" : " \u25BC";
  };

  const totalHours = entries.reduce((sum, e) => sum + e.hours, 0);

  return (
    <div>
      <table className="entry-table">
        <thead>
          <tr>
            <th style={{ width: 24 }} className="drag-handle-th" title={t.dragToReorder}></th>
            <th style={{ width: 30 }}></th>
            <th style={{ width: 130 }} onClick={() => toggleSort("date")}>
              {t.date}
              <span className="sort-indicator">{sortIndicator("date")}</span>
            </th>
            <th style={{ width: 80 }} onClick={() => toggleSort("hours")}>
              {t.hours}
              <span className="sort-indicator">{sortIndicator("hours")}</span>
            </th>
            <th onClick={() => toggleSort("descriptionText")}>
              {t.description}
              <span className="sort-indicator">
                {sortIndicator("descriptionText")}
              </span>
            </th>
            <th style={{ width: 36 }} title="Task link">&#128279;</th>
            <th style={{ width: 40 }}></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((entry) => (
            <tr
              key={entry.id}
              className={`${selectedIds.has(entry.id) ? "selected" : ""} ${dragOverId === entry.id ? "drag-over" : ""}`}
              onClick={(e) => toggleSelect(entry.id, e)}
              onDoubleClick={(e) => {
                if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "TEXTAREA") return;
                setEditingEntry(entry);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setCtxMenu({ x: e.clientX, y: e.clientY, id: entry.id });
              }}
              draggable
              onDragStart={() => handleDragStart(entry.id)}
              onDragOver={(e) => handleDragOver(e, entry.id)}
              onDrop={() => handleDrop(entry.id)}
              onDragEnd={handleDragEnd}
            >
              <td className="drag-handle" title={t.dragToReorder}>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" opacity="0.3">
                  <circle cx="4" cy="2.5" r="1" /><circle cx="8" cy="2.5" r="1" />
                  <circle cx="4" cy="6" r="1" /><circle cx="8" cy="6" r="1" />
                  <circle cx="4" cy="9.5" r="1" /><circle cx="8" cy="9.5" r="1" />
                </svg>
              </td>
              <td>
                <input
                  type="checkbox"
                  checked={selectedIds.has(entry.id)}
                  onChange={() => {}}
                />
              </td>
              <td className="td-readonly">{formatDateDisplay(entry.date)}</td>
              <td className="td-readonly td-hours">{formatHours(entry.hours)}</td>
              <td className="td-readonly td-desc">
                <span className="td-desc-text">
                  {entry.billable && <span className="bulk-billable-indicator" title="Billable">$</span>}
                  {entry.descriptionText || <span style={{ color: "var(--text-tertiary)" }}>—</span>}
                </span>
                {(entryTags.get(entry.id) ?? []).length > 0 && (
                  <div className="entry-tags-row">
                    {(entryTags.get(entry.id) ?? []).map((tag) => (
                      <span key={tag.id} className="tag-badge" style={{ background: tag.colorHex }}>{tag.name}</span>
                    ))}
                  </div>
                )}
              </td>
              <td className="td-readonly">
                {entry.taskUrl && (
                  <button
                    className="task-link-btn task-link-active"
                    onClick={(e) => { e.stopPropagation(); openUrl(entry.taskUrl!); }}
                    title={entry.taskUrl}
                  >&#128279;</button>
                )}
              </td>
              <td>
                <button
                  className="delete-btn"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const yes = await ask(t.deleteEntryConfirm, { title: t.confirm, kind: "warning" });
                    if (yes) {
                      onDeleteEntry(entry.id);
                    }
                  }}
                  title={t.deleteEntry}
                >
                  &times;
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="table-footer">
        <span>
          {entries.length} {entries.length === 1 ? t.entry : t.entries}
          {selectedIds.size > 0 && (
            <>
              {" "}&middot;{" "}
              <button
                className="btn btn-sm btn-danger"
                onClick={handleBatchDelete}
              >
                {t.deleteSelected} {selectedIds.size}
              </button>
              {onBulkEdit && (
                <>
                  {" "}
                  <button
                    className="btn btn-sm"
                    onClick={() => setBulkEditOpen((v) => !v)}
                  >
                    Bulk Edit
                  </button>
                </>
              )}
            </>
          )}
        </span>
        <span className="total-hours">
          {t.total}: {formatHours(totalHours)} {t.hours}
        </span>
      </div>

      {bulkEditOpen && selectedIds.size > 0 && (
        <div className="bulk-edit-bar">
          <span className="bulk-edit-label">Bulk edit {selectedIds.size} entries:</span>
          <input
            type="date"
            className="field-input bulk-edit-field"
            value={bulkDate}
            onChange={(e) => setBulkDate(e.target.value)}
            placeholder="Date"
          />
          <input
            className="field-input bulk-edit-field"
            value={bulkHours}
            onChange={(e) => setBulkHours(e.target.value)}
            placeholder="Hours"
            style={{ width: 80 }}
          />
          <select
            className="field-input bulk-edit-field"
            value={bulkBillable}
            onChange={(e) => setBulkBillable(e.target.value as "" | "true" | "false")}
          >
            <option value="">Billable...</option>
            <option value="true">Billable</option>
            <option value="false">Not billable</option>
          </select>
          <button className="btn btn-primary btn-sm" onClick={handleBulkEditApply}>
            Apply
          </button>
          <button className="btn btn-sm" onClick={() => setBulkEditOpen(false)}>
            Cancel
          </button>
        </div>
      )}

      {entries.length === 0 && (
        <div
          style={{
            textAlign: "center",
            padding: 40,
            color: "var(--text-secondary)",
          }}
        >
          {t.noEntriesYet}
        </div>
      )}

      {ctxMenu && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 199 }} onClick={() => setCtxMenu(null)} />
          <div className="context-menu" style={{ left: ctxMenu.x, top: ctxMenu.y }}>
            <button className="context-menu-item" onClick={() => {
              const e = entries.find((e) => e.id === ctxMenu.id);
              if (e) setEditingEntry(e);
              setCtxMenu(null);
            }}>
              Edit
            </button>
            {onDuplicateEntry && (
              <button className="context-menu-item" onClick={() => { onDuplicateEntry(ctxMenu.id); setCtxMenu(null); }}>
                {t.duplicate}
              </button>
            )}
            <button className="context-menu-item danger" onClick={async () => {
              const yes = await ask(t.deleteEntryConfirm, { title: t.confirm, kind: "warning" });
              if (yes) onDeleteEntry(ctxMenu.id);
              setCtxMenu(null);
            }}>
              {t.delete_}
            </button>
          </div>
        </>
      )}

      {tagPickerState && (
        <TagPicker
          entryId={tagPickerState.entryId}
          anchorRect={tagPickerState.rect}
          onClose={() => { setTagPickerState(null); loadTags(); }}
        />
      )}

      {editingEntry && (
        <EntryEditPopup
          entry={editingEntry}
          onSave={(data) => {
            onUpdateEntry(editingEntry.id, data);
            loadTags();
          }}
          onDelete={() => onDeleteEntry(editingEntry.id)}
          onClose={() => setEditingEntry(null)}
          suggestions={allDescriptions}
        />
      )}
    </div>
  );
}
