import { useState, useEffect, useCallback, useRef } from "react";
import type { TimeEntry } from "../types/models";
import { getAllTimesheets, getTimesheetEntries } from "../services/database";
import { formatHours } from "../services/formatHours";
import { formatDateDot } from "../services/formatDate";
import { useI18n } from "../i18n";

interface Props {
  onClose: () => void;
  onSelectTimesheet: (id: string) => void;
}

interface SearchResult {
  entry: TimeEntry;
  timesheetName: string;
  timesheetId: string;
}

export default function GlobalSearch({ onClose, onSelectTimesheet }: Props) {
  const t = useI18n();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return; }
    const lower = q.toLowerCase();
    const timesheets = await getAllTimesheets();
    const found: SearchResult[] = [];

    for (const ts of timesheets) {
      const entries = await getTimesheetEntries(ts.id);
      for (const e of entries) {
        if (
          e.descriptionText.toLowerCase().includes(lower) ||
          e.taskUrl?.toLowerCase().includes(lower)
        ) {
          found.push({
            entry: e,
            timesheetName: ts.personName || ts.fileName || "Untitled",
            timesheetId: ts.id,
          });
        }
      }
    }
    setResults(found.slice(0, 20));
    setSelectedIdx(0);
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => search(query), 200);
    return () => clearTimeout(t);
  }, [query, search]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && results[selectedIdx]) {
      onSelectTimesheet(results[selectedIdx].timesheetId);
      onClose();
    }
  }


  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="global-search" onClick={(e) => e.stopPropagation()}>
        <div className="global-search-input-row">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, color: "var(--text-tertiary)" }}>
            <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" />
            <line x1="11" y1="11" x2="14" y2="14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            className="global-search-input"
            placeholder={t.searchAllEntries}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <kbd className="global-search-kbd">ESC</kbd>
        </div>
        {results.length > 0 && (
          <div className="global-search-results">
            {results.map((r, i) => (
              <div
                key={r.entry.id}
                className={`global-search-item ${i === selectedIdx ? "active" : ""}`}
                onClick={() => { onSelectTimesheet(r.timesheetId); onClose(); }}
                onMouseEnter={() => setSelectedIdx(i)}
              >
                <div className="global-search-item-main">
                  <span className="global-search-desc">{r.entry.descriptionText}</span>
                  {r.entry.taskUrl && (
                    <span className="global-search-url">{r.entry.taskUrl}</span>
                  )}
                </div>
                <div className="global-search-item-meta">
                  <span>{r.timesheetName}</span>
                  <span>{formatDateDot(r.entry.date)}</span>
                  <span>{formatHours(r.entry.hours)}h</span>
                </div>
              </div>
            ))}
          </div>
        )}
        {query && results.length === 0 && (
          <div className="global-search-empty">{t.noResultsFound}</div>
        )}
      </div>
    </div>
  );
}
