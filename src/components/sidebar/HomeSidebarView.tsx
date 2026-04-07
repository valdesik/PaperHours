import { useState, useEffect, useCallback } from "react";
import { useI18n } from "../../i18n";
import { IconPlus, IconSearch } from "../Icons";
import {
  getAllTimesheets,
  getTimesheetEntries,
  getTimesheetTotalHours,
  getActivityLog,
  createTimeEntry,
  
} from "../../services/database";
import { formatHours } from "../../services/formatHours";

interface Props {
  onNewTimesheet: () => void;
  onSearch: () => void;
  onSelectTimesheet: (id: string) => void;
  refreshTrigger: number;
}

export default function HomeSidebarView({
  onNewTimesheet,
  onSearch,
  onSelectTimesheet,
  refreshTrigger,
}: Props) {
  const t = useI18n();
  const [todayHours, setTodayHours] = useState(0);
  const [weekHours, setWeekHours] = useState(0);
  const [pinnedTimesheets, setPinnedTimesheets] = useState<{ id: string; personName: string; fileName: string; hours: number }[]>([]);
  const [recentActions, setRecentActions] = useState<{ action: string; detail: string; time: string }[]>([]);
  const [quickDesc, setQuickDesc] = useState("");
  const [quickHours, setQuickHours] = useState("");

  const weeklyGoal = parseFloat(localStorage.getItem("weeklyGoal") ?? "0");

  const load = useCallback(async () => {
    const timesheets = await getAllTimesheets();
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    monday.setHours(0, 0, 0, 0);

    let dayH = 0;
    let wkH = 0;
    for (const ts of timesheets) {
      const entries = await getTimesheetEntries(ts.id);
      for (const e of entries) {
        const d = new Date(e.date);
        if (d.toISOString().split("T")[0] === todayStr) dayH += e.hours;
        if (d >= monday && d <= now) wkH += e.hours;
      }
    }
    setTodayHours(dayH);
    setWeekHours(wkH);

    // Pinned timesheets
    const pinned = timesheets.filter((ts: any) => ts.pinned);
    const withHours = await Promise.all(
      pinned.slice(0, 5).map(async (ts) => ({
        ...ts,
        hours: await getTimesheetTotalHours(ts.id),
      }))
    );
    setPinnedTimesheets(withHours);

    // Recent activity
    try {
      const log = await getActivityLog(4);
      setRecentActions(log.map((l: any) => ({
        action: l.action,
        detail: l.detail,
        time: timeAgo(l.createdAt),
      })));
    } catch {
      setRecentActions([]);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshTrigger]);

  async function handleQuickAdd() {
    if (!quickDesc.trim()) return;
    // Find first timesheet or most recent
    const timesheets = await getAllTimesheets();
    if (timesheets.length === 0) return;
    const ts = timesheets[0];
    await createTimeEntry({
      timesheetId: ts.id,
      descriptionText: quickDesc.trim(),
      hours: parseFloat(quickHours) || 1,
      date: new Date().toISOString(),
    });
    setQuickDesc("");
    setQuickHours("");
    await load();
  }

  function timeAgo(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  const weekPct = weeklyGoal > 0 ? Math.min(100, (weekHours / weeklyGoal) * 100) : 0;

  return (
    <div className="home-sidebar">
      {/* Quick Stats */}
      <div className="hs-stats">
        <div className="hs-stat">
          <div className="hs-stat-value">{formatHours(todayHours)}h</div>
          <div className="hs-stat-label">{t.today}</div>
        </div>
        <div className="hs-stat">
          <div className="hs-stat-value">{formatHours(weekHours)}h</div>
          <div className="hs-stat-label">{t.thisWeek}</div>
          {weeklyGoal > 0 && (
            <div className="hs-progress">
              <div className="hs-progress-fill" style={{ width: `${weekPct}%`, background: weekPct >= 100 ? "var(--success)" : "var(--accent)" }} />
            </div>
          )}
        </div>
      </div>

      {/* Quick Add */}
      <div className="hs-section">
        <div className="hs-quick-add">
          <input
            className="hs-quick-input"
            placeholder="Quick add entry..."
            value={quickDesc}
            onChange={(e) => setQuickDesc(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleQuickAdd()}
          />
          <div className="hs-quick-row">
            <input
              className="hs-quick-hours"
              type="number"
              min="0.25"
              step="0.25"
              placeholder="1h"
              value={quickHours}
              onChange={(e) => setQuickHours(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleQuickAdd()}
            />
            <button className="hs-quick-btn" onClick={handleQuickAdd} disabled={!quickDesc.trim()}>
              <IconPlus size={12} /> Add
            </button>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="hs-section">
        <button className="home-sidebar-btn" onClick={onNewTimesheet}>
          <IconPlus /> {t.newTimesheet}
        </button>
        <button className="home-sidebar-btn" onClick={onSearch}>
          <IconSearch /> {t.search}
        </button>
      </div>

      {/* Pinned Timesheets */}
      {pinnedTimesheets.length > 0 && (
        <div className="hs-section">
          <h5 className="hs-title">Pinned</h5>
          {pinnedTimesheets.map((ts) => (
            <button key={ts.id} className="hs-pinned" onClick={() => onSelectTimesheet(ts.id)}>
              <span className="hs-pinned-name">{ts.personName || ts.fileName || "Untitled"}</span>
              <span className="hs-pinned-hours">{formatHours(ts.hours)}h</span>
            </button>
          ))}
        </div>
      )}

      {/* Recent Activity */}
      {recentActions.length > 0 && (
        <div className="hs-section">
          <h5 className="hs-title">Recent</h5>
          {recentActions.map((a, i) => (
            <div key={i} className="hs-activity">
              <span className="hs-activity-text">{a.action} {a.detail}</span>
              <span className="hs-activity-time">{a.time}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
