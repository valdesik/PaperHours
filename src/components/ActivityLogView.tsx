import { useState, useEffect, useCallback } from "react";
import type { ActivityLogEntry } from "../types/models";
import { getActivityLog, clearActivityLog } from "../services/database";
import { useI18n } from "../i18n";

interface Props {
  onClose: () => void;
}

export default function ActivityLogView({ onClose }: Props) {
  const t = useI18n();
  const [entries, setEntries] = useState<ActivityLogEntry[]>([]);

  const load = useCallback(async () => {
    const logs = await getActivityLog(100);
    setEntries(logs);
  }, []);

  useEffect(() => { load(); }, [load]);

  function formatTime(iso: string) {
    const d = new Date(iso);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return t.justNow;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return d.toLocaleDateString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function getActionIcon(action: string) {
    if (action.includes("Status")) return "\u2192";
    if (action.includes("created") || action.includes("added")) return "+";
    if (action.includes("deleted") || action.includes("removed")) return "\u2212";
    if (action.includes("updated") || action.includes("edited")) return "\u270E";
    return "\u2022";
  }

  async function handleClear() {
    await clearActivityLog();
    setEntries([]);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="alog-container" onClick={(e) => e.stopPropagation()}>
        <div className="alog-header">
          <h3 className="alog-title">{t.activityLog}</h3>
          <div className="alog-header-actions">
            {entries.length > 0 && (
              <button className="btn btn-sm" onClick={handleClear}>{t.clear}</button>
            )}
            <button className="alog-close" onClick={onClose}>&times;</button>
          </div>
        </div>
        <div className="alog-list">
          {entries.length === 0 ? (
            <div className="alog-empty">{t.noActivityYet}</div>
          ) : (
            entries.map((e) => (
              <div key={e.id} className="alog-item">
                <span className="alog-icon">{getActionIcon(e.action)}</span>
                <div className="alog-content">
                  <span className="alog-action">{e.action}</span>
                  {e.detail && <span className="alog-detail">{e.detail}</span>}
                </div>
                <span className="alog-time">{formatTime(e.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
