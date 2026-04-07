import { useState, useEffect, useRef, useMemo } from "react";
import { useI18n } from "../i18n";

interface Command {
  id: string;
  label: string;
  shortcut?: string;
  section: string;
  icon: string;
  action: () => void;
}

interface Props {
  onClose: () => void;
  commands: Command[];
}

export type { Command };

export default function CommandPalette({ onClose, commands }: Props) {
  const t = useI18n();
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    if (!query.trim()) return commands;
    const lower = query.toLowerCase();
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(lower) ||
        c.section.toLowerCase().includes(lower)
    );
  }, [query, commands]);

  // Group by section
  const sections = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const cmd of filtered) {
      const arr = map.get(cmd.section) || [];
      arr.push(cmd);
      map.set(cmd.section, arr);
    }
    return map;
  }, [filtered]);

  // Flat list for keyboard nav
  const flatList = useMemo(() => {
    const arr: Command[] = [];
    for (const cmds of sections.values()) arr.push(...cmds);
    return arr;
  }, [sections]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector(".cp-item.cp-active");
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  function execute(cmd: Command) {
    onClose();
    // Small delay so overlay closes before action runs
    requestAnimationFrame(() => cmd.action());
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(i + 1, flatList.length - 1));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(i - 1, 0));
    }
    if (e.key === "Enter" && flatList[selectedIdx]) {
      e.preventDefault();
      execute(flatList[selectedIdx]);
    }
  }

  let itemIdx = -1;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="cp-container" onClick={(e) => e.stopPropagation()}>
        <div className="cp-input-row">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            style={{ flexShrink: 0, color: "var(--text-tertiary)" }}
          >
            <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" />
            <line x1="11" y1="11" x2="14" y2="14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            className="cp-input"
            placeholder={t.typeCommand}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <kbd className="cp-kbd">ESC</kbd>
        </div>

        <div className="cp-list" ref={listRef}>
          {flatList.length === 0 && (
            <div className="cp-empty">{t.noMatchingCommands}</div>
          )}
          {Array.from(sections.entries()).map(([section, cmds]) => (
            <div key={section} className="cp-section">
              <div className="cp-section-title">{section}</div>
              {cmds.map((cmd) => {
                itemIdx++;
                const idx = itemIdx;
                return (
                  <div
                    key={cmd.id}
                    className={`cp-item ${idx === selectedIdx ? "cp-active" : ""}`}
                    onClick={() => execute(cmd)}
                    onMouseEnter={() => setSelectedIdx(idx)}
                  >
                    <span className="cp-icon">{cmd.icon}</span>
                    <span className="cp-label">{cmd.label}</span>
                    {cmd.shortcut && (
                      <kbd className="cp-shortcut">{cmd.shortcut}</kbd>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
