import { useState, useEffect, useCallback } from "react";
import {
  getRecurringEntries,
  createRecurringEntry,
  updateRecurringEntry,
  deleteRecurringEntry,
  DAY_NAMES,
  type RecurringEntry,
} from "../../services/database";

interface Props {
  timesheetId: string;
}

export default function RecurringPanel({ timesheetId }: Props) {
  const [entries, setEntries] = useState<RecurringEntry[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newDesc, setNewDesc] = useState("");
  const [newHours, setNewHours] = useState("1");
  const [newFreq, setNewFreq] = useState<"daily" | "weekly">("weekly");
  const [newDay, setNewDay] = useState(1); // Monday

  const load = useCallback(async () => {
    setEntries(await getRecurringEntries(timesheetId));
  }, [timesheetId]);

  useEffect(() => { load(); }, [load]);

  async function handleCreate() {
    if (!newDesc.trim()) return;
    await createRecurringEntry({
      description: newDesc.trim(),
      hours: parseFloat(newHours) || 1,
      timesheetId,
      frequency: newFreq,
      dayOfWeek: newDay,
    });
    setNewDesc("");
    setShowAdd(false);
    await load();
  }

  async function handleToggle(id: string, active: boolean) {
    await updateRecurringEntry(id, { active: !active });
    await load();
  }

  async function handleDelete(id: string) {
    await deleteRecurringEntry(id);
    await load();
  }

  return (
    <div className="templates-panel">
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>Recurring Entries</span>
        <div style={{ flex: 1 }} />
        <button className="btn btn-sm" onClick={() => setShowAdd((v) => !v)}>
          {showAdd ? "Cancel" : "+ Add"}
        </button>
      </div>

      {showAdd && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8, padding: 8, background: "var(--bg-secondary)", borderRadius: 8 }}>
          <input className="field-input" placeholder="Description..." value={newDesc} onChange={(e) => setNewDesc(e.target.value)} style={{ fontSize: 12 }} />
          <div style={{ display: "flex", gap: 6 }}>
            <input className="field-input" type="number" min="0.25" step="0.25" value={newHours} onChange={(e) => setNewHours(e.target.value)} style={{ width: 60, fontSize: 12 }} />
            <select className="field-select" value={newFreq} onChange={(e) => setNewFreq(e.target.value as "daily" | "weekly")} style={{ fontSize: 12 }}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
            {newFreq === "weekly" && (
              <select className="field-select" value={newDay} onChange={(e) => setNewDay(+e.target.value)} style={{ fontSize: 12 }}>
                {DAY_NAMES.map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
            )}
            <button className="btn btn-sm btn-primary" onClick={handleCreate} disabled={!newDesc.trim()}>Add</button>
          </div>
        </div>
      )}

      {entries.length === 0 && !showAdd && (
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", padding: "8px 0" }}>
          No recurring entries. They auto-create time entries on schedule.
        </div>
      )}

      {entries.map((re) => (
        <div key={re.id} className="template-row" style={{ opacity: re.active ? 1 : 0.5 }}>
          <button
            className={`agenda-check ${re.active ? "agenda-checked" : ""}`}
            onClick={() => handleToggle(re.id, re.active)}
            style={{ width: 16, height: 16, fontSize: 9 }}
          >
            {re.active ? "\u2713" : ""}
          </button>
          <span className="template-name">{re.description}</span>
          <span className="template-count">
            {re.hours}h {re.frequency === "daily" ? "daily" : DAY_NAMES[re.dayOfWeek]}
          </span>
          <button className="btn btn-sm" onClick={() => handleDelete(re.id)}>&times;</button>
        </div>
      ))}
    </div>
  );
}
