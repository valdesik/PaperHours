import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  getAllTags,
  createTag,
  getEntryTags,
  addEntryTag,
  removeEntryTag,
  type Tag,
} from "../../services/database";

const TAG_COLORS = [
  "#636366", "#007AFF", "#34C759", "#FF9500", "#FF3B30",
  "#AF52DE", "#FF2D55", "#5AC8FA", "#FFCC00", "#00C7BE",
];

interface Props {
  entryId: string;
  anchorRect: DOMRect;
  onClose: () => void;
}

export default function TagPicker({ entryId, anchorRect, onClose }: Props) {
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [entryTagIds, setEntryTagIds] = useState<Set<string>>(new Set());
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(TAG_COLORS[1]);

  const load = useCallback(async () => {
    const [tags, eTags] = await Promise.all([
      getAllTags(),
      getEntryTags(entryId),
    ]);
    setAllTags(tags);
    setEntryTagIds(new Set(eTags.map((t) => t.id)));
  }, [entryId]);

  useEffect(() => { load(); }, [load]);

  async function handleToggleTag(tagId: string) {
    if (entryTagIds.has(tagId)) {
      await removeEntryTag(entryId, tagId);
    } else {
      await addEntryTag(entryId, tagId);
    }
    await load();
  }

  async function handleCreateTag() {
    if (!newName.trim()) return;
    const tag = await createTag(newName.trim(), newColor);
    await addEntryTag(entryId, tag.id);
    setNewName("");
    await load();
  }

  const top = anchorRect.bottom + 4;
  const left = Math.min(anchorRect.left, window.innerWidth - 260);

  return createPortal(
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 299 }} onClick={onClose} />
      <div className="tag-picker" style={{ top, left }}>
        <div className="tag-picker-title">Labels</div>
        <div className="tag-picker-list">
          {allTags.map((tag) => (
            <button
              key={tag.id}
              className={`tag-picker-item ${entryTagIds.has(tag.id) ? "tag-picker-selected" : ""}`}
              onClick={() => handleToggleTag(tag.id)}
            >
              <span className="tag-badge" style={{ background: tag.colorHex }}>
                {tag.name}
              </span>
              {entryTagIds.has(tag.id) && <span className="tag-picker-check">&#10003;</span>}
            </button>
          ))}
          {allTags.length === 0 && (
            <div style={{ padding: "8px 0", color: "var(--text-tertiary)", fontSize: 12, textAlign: "center" }}>
              No labels yet
            </div>
          )}
        </div>
        <div className="tag-picker-divider" />
        <div className="tag-picker-create">
          <div className="tag-picker-colors">
            {TAG_COLORS.map((c) => (
              <button
                key={c}
                className={`tag-picker-color ${newColor === c ? "tag-picker-color-active" : ""}`}
                style={{ background: c }}
                onClick={() => setNewColor(c)}
              />
            ))}
          </div>
          <div className="tag-picker-create-row">
            <input
              className="tag-picker-input"
              placeholder="New label..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateTag()}
            />
            <button
              className="tag-picker-add"
              onClick={handleCreateTag}
              disabled={!newName.trim()}
            >
              +
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
