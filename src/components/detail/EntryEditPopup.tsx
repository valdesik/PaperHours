import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import type { TimeEntry } from "../../types/models";
import { getEntryTags, getAllTags, addEntryTag, removeEntryTag, createTag, getEntryComments, createEntryComment, deleteEntryComment, type Tag, type EntryComment } from "../../services/database";

import { useI18n } from "../../i18n";
import { formatDateForInput } from "../../services/formatDate";

interface Props {
  entry: TimeEntry;
  onSave: (data: Partial<TimeEntry>) => void;
  onDelete: () => void;
  onClose: () => void;
  suggestions?: string[];
}

// Auto-detect URLs and ticket IDs in text
function detectUrl(text: string): string | null {
  // Full URLs
  const urlMatch = text.match(/(https?:\/\/[^\s]+)/);
  if (urlMatch) return urlMatch[1];
  // JIRA-style: PROJ-123
  const jiraMatch = text.match(/\b([A-Z]{2,10}-\d+)\b/);
  if (jiraMatch) return `https://jira.atlassian.net/browse/${jiraMatch[1]}`;
  return null;
}

export default function EntryEditPopup({ entry, onSave, onDelete, onClose }: Props) {
  const t = useI18n();
  const [date, setDate] = useState(entry.date);
  const [desc, setDesc] = useState(entry.descriptionText);
  const [hours, setHours] = useState(String(entry.hours));
  const [taskUrl, setTaskUrl] = useState(entry.taskUrl ?? "");
  const [billable, setBillable] = useState(entry.billable ?? false);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [entryTagIds, setEntryTagIds] = useState<Set<string>>(new Set());
  const [newTagName, setNewTagName] = useState("");
  const [comments, setComments] = useState<EntryComment[]>([]);
  const [newComment, setNewComment] = useState("");

  const TAG_COLORS = ["#007AFF", "#34C759", "#FF9500", "#FF3B30", "#AF52DE", "#FF2D55", "#5AC8FA", "#FFCC00"];

  const loadTags = useCallback(async () => {
    const [tags, eTags, cmts] = await Promise.all([
      getAllTags(), getEntryTags(entry.id), getEntryComments(entry.id),
    ]);
    setAllTags(tags);
    setEntryTagIds(new Set(eTags.map((t) => t.id)));
    setComments(cmts);
  }, [entry.id]);

  useEffect(() => { loadTags(); }, [loadTags]);

  async function handleCreateAndAddTag() {
    if (!newTagName.trim()) return;
    const color = TAG_COLORS[allTags.length % TAG_COLORS.length];
    const tag = await createTag(newTagName.trim(), color);
    await addEntryTag(entry.id, tag.id);
    setNewTagName("");
    await loadTags();
  }


  function handleSave() {
    const numHours = parseFloat(hours.replace(",", "."));
    onSave({
      date,
      descriptionText: desc,
      hours: isNaN(numHours) ? entry.hours : numHours,
      billable,
      taskUrl: taskUrl.trim() || null,
    });
    onClose();
  }

  async function handleToggleTag(tagId: string) {
    if (entryTagIds.has(tagId)) {
      await removeEntryTag(entry.id, tagId);
    } else {
      await addEntryTag(entry.id, tagId);
    }
    await loadTags();
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="entry-popup" onClick={(e) => e.stopPropagation()}>
        <div className="entry-popup-header">
          <h3 className="entry-popup-title">{t.editEntry}</h3>
          <button className="pm-close-btn" onClick={onClose}>&times;</button>
        </div>

        <div className="entry-popup-body">
          {/* Date + Hours + Billable in one row */}
          <div className="ep-inline-row">
            <div className="ep-inline-field" style={{ flex: 1 }}>
              <label className="entry-popup-label">Date</label>
              <div className="ep-date-row">
                <input
                  type="date"
                  className="field-input"
                  value={formatDateForInput(date)}
                  onChange={(e) => setDate(new Date(e.target.value).toISOString())}
                  style={{ flex: 1 }}
                />
                <button
                  className="ep-today-btn"
                  onClick={() => setDate(new Date().toISOString())}
                  title="Today"
                >
                  Today
                </button>
              </div>
            </div>
            <div className="ep-inline-field" style={{ width: 100 }}>
              <label className="entry-popup-label">Hours</label>
              <input
                className="field-input"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="ep-inline-field">
              <label className="entry-popup-label">Billable</label>
              <label className="bulk-toggle-switch" style={{ marginTop: 6 }}>
                <input
                  type="checkbox"
                  checked={billable}
                  onChange={(e) => setBillable(e.target.checked)}
                />
                <span className="bulk-toggle-slider" />
              </label>
            </div>
          </div>

          <div className="entry-popup-row">
            <label className="entry-popup-label">Description</label>
            <textarea
              className="field-input entry-popup-desc"
              value={desc}
              onChange={(e) => {
                setDesc(e.target.value);
                if (!taskUrl.trim()) {
                  const detected = detectUrl(e.target.value);
                  if (detected) setTaskUrl(detected);
                }
              }}
              placeholder="What did you work on?"
              rows={3}
            />
          </div>

          <div className="entry-popup-row">
            <label className="entry-popup-label">Task Link</label>
            <input
              className="field-input"
              value={taskUrl}
              onChange={(e) => setTaskUrl(e.target.value)}
              placeholder="https://linear.app/... or https://jira.com/..."
            />
          </div>

          {/* Tags */}
          <div className="entry-popup-row">
            <label className="entry-popup-label">Labels</label>
            <div className="entry-popup-tags">
              {allTags.map((tag) => (
                <button
                  key={tag.id}
                  className={`entry-popup-tag ${entryTagIds.has(tag.id) ? "entry-popup-tag-active" : ""}`}
                  style={{ "--tag-color": tag.colorHex } as React.CSSProperties}
                  onClick={() => handleToggleTag(tag.id)}
                >
                  {tag.name}
                </button>
              ))}
              <div className="entry-popup-tag-create">
                <input
                  className="entry-popup-tag-input"
                  placeholder={t.newLabelInline}
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreateAndAddTag()}
                />
                {newTagName.trim() && (
                  <button className="entry-popup-tag-add" onClick={handleCreateAndAddTag}>+</button>
                )}
              </div>
            </div>
          </div>
          {/* Comments */}
          <div className="entry-popup-row">
            <label className="entry-popup-label">Comments ({comments.length})</label>
            <div className="entry-comments">
              {comments.map((c) => (
                <div key={c.id} className="entry-comment">
                  <div className="entry-comment-header">
                    <span className="entry-comment-author">{c.author || "Anonymous"}</span>
                    <span className="entry-comment-time">{new Date(c.createdAt).toLocaleString()}</span>
                    <button className="entry-comment-delete" onClick={async () => { await deleteEntryComment(c.id); await loadTags(); }}>&times;</button>
                  </div>
                  <div className="entry-comment-text">{c.text}</div>
                </div>
              ))}
              <div className="entry-comment-add">
                <textarea
                  className="field-input"
                  placeholder="Add a comment..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === "Enter" && !e.shiftKey && newComment.trim()) {
                      e.preventDefault();
                      await createEntryComment(entry.id, newComment.trim());
                      setNewComment("");
                      await loadTags();
                    }
                  }}
                  rows={2}
                  style={{ fontSize: 12, resize: "vertical", fontFamily: "inherit" }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="entry-popup-footer">
          <button className="btn btn-danger btn-sm" onClick={() => { onDelete(); onClose(); }}>
            Delete Entry
          </button>
          <div style={{ flex: 1 }} />
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave}>Save</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
