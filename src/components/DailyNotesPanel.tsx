import { useState, useEffect, useCallback, useRef } from "react";
import { getDailyNote, saveDailyNote, getRecentNotes, type DailyNote } from "../services/database";

interface Props {
  onSelectDate?: (dateKey: string) => void;
}

export default function DailyNotesPanel({ onSelectDate }: Props) {
  const [dateKey, setDateKey] = useState(() => new Date().toISOString().split("T")[0]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [recentDates, setRecentDates] = useState<DailyNote[]>([]);
  const [saved, setSaved] = useState(true);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const note = await getDailyNote(dateKey);
    setTitle(note?.title ?? "");
    setContent(note?.content ?? "");
    setSaved(true);
    const recent = await getRecentNotes(20);
    setRecentDates(recent);
  }, [dateKey]);

  useEffect(() => { load(); }, [load]);

  function handleChange(newTitle: string, newContent: string) {
    setTitle(newTitle);
    setContent(newContent);
    setSaved(false);
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(async () => {
      await saveDailyNote(dateKey, newTitle, newContent);
      setSaved(true);
    }, 800);
  }

  function goToday() {
    setDateKey(new Date().toISOString().split("T")[0]);
  }

  function shiftDay(delta: number) {
    const d = new Date(dateKey);
    d.setDate(d.getDate() + delta);
    setDateKey(d.toISOString().split("T")[0]);
  }

  const isToday = dateKey === new Date().toISOString().split("T")[0];
  const dayLabel = new Date(dateKey).toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  // Render content with basic formatting
  function renderContent(text: string) {
    return text.split("\n").map((line, i) => {
      // Highlight @mentions
      const parts = line.split(/(@\w[\w\s]*\w)/g);
      const rendered = parts.map((part, j) => {
        if (part.startsWith("@")) {
          return <span key={j} className="note-mention">{part}</span>;
        }
        // Highlight ticket IDs like SUP-259, BACK-706, QA-911
        const ticketParts = part.split(/\b([A-Z]{2,10}-\d+)\b/g);
        return ticketParts.map((tp, k) =>
          /^[A-Z]{2,10}-\d+$/.test(tp)
            ? <span key={`${j}-${k}`} className="note-ticket">{tp}</span>
            : tp
        );
      });
      return <div key={i} className="note-line">{rendered}</div>;
    });
  }

  return (
    <div className="daily-notes">
      {/* Date nav */}
      <div className="dn-header">
        <button className="dn-nav" onClick={() => shiftDay(-1)}>&lsaquo;</button>
        <div className="dn-date-info">
          <span className={`dn-date ${isToday ? "dn-today" : ""}`}>{dayLabel}</span>
          {!saved && <span className="dn-saving">Saving...</span>}
          {saved && content && <span className="dn-saved">Saved</span>}
        </div>
        <button className="dn-nav" onClick={() => shiftDay(1)}>&rsaquo;</button>
        {!isToday && (
          <button className="btn btn-sm" onClick={goToday} style={{ marginLeft: 8 }}>Today</button>
        )}
      </div>

      {/* Title */}
      <input
        className="dn-title"
        value={title}
        onChange={(e) => handleChange(e.target.value, content)}
        placeholder="Meeting title / Agenda..."
      />

      {/* Editor */}
      <textarea
        className="dn-editor"
        value={content}
        onChange={(e) => handleChange(title, e.target.value)}
        placeholder={"Write your notes here...\n\n* Use bullet points\n* @mention people\n* Reference tickets like SUP-259"}
      />

      {/* Preview */}
      {content && (
        <div className="dn-preview">
          <div className="dn-preview-label">Preview</div>
          <div className="dn-preview-content">
            {renderContent(content)}
          </div>
        </div>
      )}

      {/* Recent notes */}
      {recentDates.length > 0 && (
        <div className="dn-recent">
          <div className="dn-recent-label">Recent Notes</div>
          {recentDates.filter((n) => n.dateKey !== dateKey).slice(0, 8).map((n) => (
            <button
              key={n.dateKey}
              className="dn-recent-item"
              onClick={() => { setDateKey(n.dateKey); onSelectDate?.(n.dateKey); }}
            >
              <span className="dn-recent-date">
                {new Date(n.dateKey).toLocaleDateString("en", { month: "short", day: "numeric" })}
              </span>
              <span className="dn-recent-title">{n.title || n.content.substring(0, 40)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
