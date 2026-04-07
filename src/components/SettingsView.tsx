import { useState, useEffect, useRef } from "react";
import type { AppLanguage } from "../types/models";
import { getAllTags, createTag, updateTag, deleteTag, type Tag } from "../services/database";
import { loadReminderSettings, saveReminderSettings, TIMEZONES, type ReminderSettings } from "../hooks/useReminder";
import { loadSyncConfig, saveSyncConfig, type SyncConfig } from "../services/cloudSync";
import { loadWebhookConfig, saveWebhookConfig, type WebhookConfig } from "../services/webhooks";
import { loadIntegrationConfig, saveIntegrationConfig, type IntegrationConfig } from "../services/integrations";
import { IconLinear, IconGitHub, IconJira, IconNotion, IconSlack, IconTelegram } from "./Icons";
import { getAllClients, createClient, deleteClient } from "../services/database";
import AutoTrackSettings from "./AutoTrackSettings";
import { useI18n } from "../i18n";
import BugTracker from "./BugTracker";
import { loadDbConfig, saveDbConfig, reconnectDb, migrateToNewBackend, type DbConfig } from "../services/database";

const TAG_COLORS = [
  "#636366", "#007AFF", "#34C759", "#FF9500", "#FF3B30",
  "#AF52DE", "#FF2D55", "#5AC8FA", "#FFCC00", "#00C7BE",
];

interface Props {
  appLanguage: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  activeSection: string;
}

export default function SettingsView({ appLanguage, onLanguageChange, activeSection }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const t = useI18n();
  // Theme
  const [theme, setTheme] = useState<"system" | "light" | "dark">(
    () => (localStorage.getItem("theme") as "system" | "light" | "dark") || "system"
  );

  function applyTheme(t: "system" | "light" | "dark") {
    setTheme(t);
    localStorage.setItem("theme", t);
    if (t === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
  }

  // Theme is applied in main.tsx on startup — no need for mount effect here

  // General
  const [defaultLanguage, setDefaultLanguage] = useState<AppLanguage>(
    () => (localStorage.getItem("defaultLanguage") as AppLanguage) || "en"
  );
  const [pdfDarkMode, setPdfDarkMode] = useState(
    () => localStorage.getItem("pdfDarkMode") === "true"
  );
  const [pdfShowSignature, setPdfShowSignature] = useState(
    () => localStorage.getItem("pdfShowSignature") === "true"
  );

  // Time Rounding
  const [roundingMinutes, setRoundingMinutes] = useState(
    () => parseInt(localStorage.getItem("roundingMinutes") ?? "0", 10)
  );

  // Overtime
  const [overtimeDailyLimit, setOvertimeDailyLimit] = useState(
    () => parseFloat(localStorage.getItem("overtimeDailyLimit") ?? "8")
  );
  const [overtimeWeeklyLimit, setOvertimeWeeklyLimit] = useState(
    () => parseFloat(localStorage.getItem("overtimeWeeklyLimit") ?? "40")
  );

  // Goals
  const [weeklyGoal, setWeeklyGoal] = useState(
    () => parseFloat(localStorage.getItem("weeklyGoal") ?? "0")
  );
  const [monthlyGoal, setMonthlyGoal] = useState(
    () => parseFloat(localStorage.getItem("monthlyGoal") ?? "0")
  );

  // Defaults
  const [defaultName, setDefaultName] = useState(
    () => localStorage.getItem("lastPersonName") ?? ""
  );
  const [defaultPosition, setDefaultPosition] = useState(
    () => localStorage.getItem("lastPosition") ?? ""
  );

  // Tags
  const [tags, setTags] = useState<Tag[]>([]);
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editTagName, setEditTagName] = useState("");
  const [editTagColor, setEditTagColor] = useState(TAG_COLORS[1]);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[1]);

  // Reminders
  const [reminder, setReminder] = useState<ReminderSettings>(loadReminderSettings);

  function updateReminder(patch: Partial<ReminderSettings>) {
    setReminder((prev) => {
      const next = { ...prev, ...patch };
      saveReminderSettings(next);
      return next;
    });
  }

  const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Cloud Sync
  const [sync, setSync] = useState<SyncConfig>(loadSyncConfig);
  function updateSync(patch: Partial<SyncConfig>) {
    setSync((prev) => { const next = { ...prev, ...patch }; saveSyncConfig(next); return next; });
  }

  // Webhooks
  const [webhook, setWebhook] = useState<WebhookConfig>(loadWebhookConfig);
  function updateWebhook(patch: Partial<WebhookConfig>) {
    setWebhook((prev) => { const next = { ...prev, ...patch }; saveWebhookConfig(next); return next; });
  }

  // Integrations
  const [integrations, setIntegrations] = useState<IntegrationConfig>(loadIntegrationConfig);
  function updateIntegration<K extends keyof IntegrationConfig>(key: K, patch: Partial<IntegrationConfig[K]>) {
    setIntegrations((prev) => {
      const next = { ...prev, [key]: { ...prev[key], ...patch } };
      saveIntegrationConfig(next);
      return next;
    });
  }

  // Clients
  const [clients, setClients] = useState<{ id: string; name: string; email: string; phone: string; address: string }[]>([]);
  const [newClientName, setNewClientName] = useState("");
  async function loadClients() { setClients(await getAllClients()); }
  useEffect(() => { loadClients(); }, []);

  useEffect(() => { loadTags(); }, []);

  // activeSection controls which panel is shown (no scrolling)

  async function loadTags() {
    setTags(await getAllTags());
  }

  function save(key: string, value: string) {
    localStorage.setItem(key, value);
  }

  async function handleCreateTag() {
    if (!newTagName.trim()) return;
    await createTag(newTagName.trim(), newTagColor);
    setNewTagName("");
    await loadTags();
  }

  async function handleSaveTag(id: string) {
    await updateTag(id, editTagName, editTagColor);
    setEditingTagId(null);
    await loadTags();
  }

  async function handleDeleteTag(id: string) {
    await deleteTag(id);
    await loadTags();
  }

  return (
    <div className="settings" ref={containerRef}>
      {/* Language */}
      {activeSection === "language" && (
      <section className="settings-section" id="settings-language">
        <h3 className="settings-section-title">{t.language}</h3>
        <div className="settings-row">
          <span className="settings-label">{t.appLanguage}</span>
          <div className="segmented">
            <button className={`segmented-option ${appLanguage === "en" ? "active" : ""}`} onClick={() => onLanguageChange("en")}>
              English
            </button>
            <button className={`segmented-option ${appLanguage === "no" ? "active" : ""}`} onClick={() => onLanguageChange("no")}>
              Norsk
            </button>
          </div>
        </div>
        <div className="settings-row">
          <span className="settings-label">{t.defaultForPDF}</span>
          <div className="segmented">
            <button className={`segmented-option ${defaultLanguage === "en" ? "active" : ""}`} onClick={() => { setDefaultLanguage("en"); save("defaultLanguage", "en"); }}>
              English
            </button>
            <button className={`segmented-option ${defaultLanguage === "no" ? "active" : ""}`} onClick={() => { setDefaultLanguage("no"); save("defaultLanguage", "no"); }}>
              Norsk
            </button>
          </div>
        </div>
      </section>
      )}

      {/* General */}
      {activeSection === "general" && (
      <section className="settings-section" id="settings-general">
        <h3 className="settings-section-title">{t.general}</h3>
        <div className="settings-row">
          <span className="settings-label">Theme</span>
          <div className="segmented">
            <button className={`segmented-option ${theme === "system" ? "active" : ""}`} onClick={() => applyTheme("system")}>System</button>
            <button className={`segmented-option ${theme === "light" ? "active" : ""}`} onClick={() => applyTheme("light")}>Light</button>
            <button className={`segmented-option ${theme === "dark" ? "active" : ""}`} onClick={() => applyTheme("dark")}>Dark</button>
          </div>
        </div>
        <div className="settings-row">
          <span className="settings-label">{t.pdfDarkMode}</span>
          <button className={`toggle-switch ${pdfDarkMode ? "on" : ""}`} onClick={() => { setPdfDarkMode((v) => { save("pdfDarkMode", String(!v)); return !v; }); }} />
        </div>
        <div className="settings-row">
          <span className="settings-label">{t.pdfSignature}</span>
          <button className={`toggle-switch ${pdfShowSignature ? "on" : ""}`} onClick={() => { setPdfShowSignature((v) => { save("pdfShowSignature", String(!v)); return !v; }); }} />
        </div>
        <div className="settings-row">
          <span className="settings-label">Time Rounding</span>
          <div className="segmented">
            {([
              { label: "None", value: 0 },
              { label: "5 min", value: 5 },
              { label: "10 min", value: 10 },
              { label: "15 min", value: 15 },
              { label: "30 min", value: 30 },
            ] as const).map((opt) => (
              <button
                key={opt.value}
                className={`segmented-option ${roundingMinutes === opt.value ? "active" : ""}`}
                onClick={() => { setRoundingMinutes(opt.value); save("roundingMinutes", String(opt.value)); }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <span className="settings-label">Daily limit</span>
          <input className="field-input" type="number" min="0" step="1" value={overtimeDailyLimit || ""} placeholder="8" style={{ width: 80 }}
            onChange={(e) => { const v = parseFloat(e.target.value) || 0; setOvertimeDailyLimit(v); save("overtimeDailyLimit", String(v)); }}
          />
          <span className="settings-unit">hours</span>
        </div>
        <div className="settings-row">
          <span className="settings-label">Weekly limit</span>
          <input className="field-input" type="number" min="0" step="1" value={overtimeWeeklyLimit || ""} placeholder="40" style={{ width: 80 }}
            onChange={(e) => { const v = parseFloat(e.target.value) || 0; setOvertimeWeeklyLimit(v); save("overtimeWeeklyLimit", String(v)); }}
          />
          <span className="settings-unit">hours</span>
        </div>
        <p className="settings-hint">Hours beyond these limits count as overtime</p>
      </section>

      )}

      {/* Goals */}
      {activeSection === "goals" && (
      <section className="settings-section" id="settings-goals">
        <h3 className="settings-section-title">{t.goals}</h3>
        <div className="settings-row">
          <span className="settings-label">{t.weeklyTarget}</span>
          <input className="field-input" type="number" min="0" step="1" value={weeklyGoal || ""} placeholder="0" style={{ width: 80 }}
            onChange={(e) => { const v = parseFloat(e.target.value) || 0; setWeeklyGoal(v); save("weeklyGoal", String(v)); }}
          />
          <span className="settings-unit">{t.hours}</span>
        </div>
        <div className="settings-row">
          <span className="settings-label">{t.monthlyTarget}</span>
          <input className="field-input" type="number" min="0" step="1" value={monthlyGoal || ""} placeholder="0" style={{ width: 80 }}
            onChange={(e) => { const v = parseFloat(e.target.value) || 0; setMonthlyGoal(v); save("monthlyGoal", String(v)); }}
          />
          <span className="settings-unit">{t.hours}</span>
        </div>
      </section>
      )}

      {/* Defaults */}
      {activeSection === "defaults" && (
      <section className="settings-section" id="settings-defaults">
        <h3 className="settings-section-title">{t.defaultValues}</h3>
        <p className="settings-hint">{t.preFilledHint}</p>
        <div className="settings-row">
          <span className="settings-label">{t.authorName}</span>
          <input className="field-input" value={defaultName} placeholder={t.yourName} style={{ width: 200 }}
            onChange={(e) => { setDefaultName(e.target.value); save("lastPersonName", e.target.value); }}
          />
        </div>
        <div className="settings-row">
          <span className="settings-label">{t.position}</span>
          <input className="field-input" value={defaultPosition} placeholder="Developer" style={{ width: 200 }}
            onChange={(e) => { setDefaultPosition(e.target.value); save("lastPosition", e.target.value); }}
          />
        </div>
      </section>
      )}

      {/* Tags / Labels */}
      {activeSection === "labels" && (
      <section className="settings-section" id="settings-labels">
        <h3 className="settings-section-title">{t.labels}</h3>
        <p className="settings-hint">{t.labelsHint}</p>
        <div className="settings-tags">
          {tags.map((tag) => (
            <div key={tag.id} className="settings-tag-row">
              {editingTagId === tag.id ? (
                <div className="settings-tag-edit">
                  <div className="tag-picker-colors" style={{ marginBottom: 4 }}>
                    {TAG_COLORS.map((c) => (
                      <button key={c} className={`tag-picker-color ${editTagColor === c ? "tag-picker-color-active" : ""}`} style={{ background: c }} onClick={() => setEditTagColor(c)} />
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input className="field-input" value={editTagName} onChange={(e) => setEditTagName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSaveTag(tag.id)} autoFocus style={{ flex: 1, fontSize: 12 }} />
                    <button className="btn btn-sm btn-primary" onClick={() => handleSaveTag(tag.id)}>{t.save}</button>
                    <button className="btn btn-sm" onClick={() => setEditingTagId(null)}>{t.cancel}</button>
                  </div>
                </div>
              ) : (
                <div className="settings-tag-display">
                  <span className="tag-badge" style={{ background: tag.colorHex }}>{tag.name}</span>
                  <button className="btn btn-sm" onClick={() => { setEditingTagId(tag.id); setEditTagName(tag.name); setEditTagColor(tag.colorHex); }}>{t.edit}</button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDeleteTag(tag.id)}>{t.delete_}</button>
                </div>
              )}
            </div>
          ))}
          <div className="settings-tag-create">
            <div className="tag-picker-colors" style={{ marginBottom: 4 }}>
              {TAG_COLORS.map((c) => (
                <button key={c} className={`tag-picker-color ${newTagColor === c ? "tag-picker-color-active" : ""}`} style={{ background: c }} onClick={() => setNewTagColor(c)} />
              ))}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input className="field-input" placeholder={t.newLabel} value={newTagName} onChange={(e) => setNewTagName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleCreateTag()} style={{ flex: 1, fontSize: 12 }} />
              <button className="btn btn-sm btn-primary" onClick={handleCreateTag} disabled={!newTagName.trim()}>{t.add}</button>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Reminders */}
      {activeSection === "reminders" && (
      <section className="settings-section" id="settings-reminders">
        <h3 className="settings-section-title">{t.reminders}</h3>
        <p className="settings-hint">Get notified if you haven't logged hours on work days.</p>

        <div className="settings-row">
          <span className="settings-label">Enabled</span>
          <button
            className={`toggle-switch ${reminder.enabled ? "on" : ""}`}
            onClick={() => updateReminder({ enabled: !reminder.enabled })}
          />
        </div>

        {reminder.enabled && (
          <>
            <div className="settings-row">
              <span className="settings-label">Remind at</span>
              <select
                className="field-select"
                value={reminder.hour}
                onChange={(e) => updateReminder({ hour: +e.target.value })}
                style={{ width: 70 }}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>
                ))}
              </select>
              <span style={{ color: "var(--text-tertiary)", fontSize: 12 }}>:</span>
              <select
                className="field-select"
                value={reminder.minute}
                onChange={(e) => updateReminder({ minute: +e.target.value })}
                style={{ width: 65 }}
              >
                {[0, 15, 30, 45].map((m) => (
                  <option key={m} value={m}>{String(m).padStart(2, "0")}</option>
                ))}
              </select>
            </div>

            <div className="settings-row">
              <span className="settings-label">Timezone</span>
              <select
                className="field-select"
                value={reminder.timezone}
                onChange={(e) => updateReminder({ timezone: e.target.value })}
                style={{ width: 200 }}
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>{tz.replace(/_/g, " ")}</option>
                ))}
              </select>
            </div>

            <div className="settings-row" style={{ alignItems: "flex-start" }}>
              <span className="settings-label">Work days</span>
              <div className="reminder-days">
                {DAY_LABELS.map((label, i) => (
                  <button
                    key={i}
                    className={`reminder-day ${reminder.days.includes(i) ? "reminder-day-active" : ""}`}
                    onClick={() => {
                      const days = reminder.days.includes(i)
                        ? reminder.days.filter((d) => d !== i)
                        : [...reminder.days, i].sort();
                      updateReminder({ days });
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
      )}

      {/* Webhooks */}
      {activeSection === "webhooks" && (
      <section className="settings-section" id="settings-webhooks">
        <h3 className="settings-section-title">Webhooks</h3>
        <p className="settings-hint">Send HTTP POST when events happen (Zapier, Make, custom API).</p>
        <div className="settings-row">
          <span className="settings-label">Enabled</span>
          <button className={`toggle-switch ${webhook.enabled ? "on" : ""}`} onClick={() => updateWebhook({ enabled: !webhook.enabled })} />
        </div>
        {webhook.enabled && (
          <>
            <div className="settings-row">
              <span className="settings-label">Webhook URL</span>
              <input className="field-input" value={webhook.url} onChange={(e) => updateWebhook({ url: e.target.value })} placeholder="https://hooks.zapier.com/..." style={{ flex: 1 }} />
            </div>
            <div className="settings-row">
              <span className="settings-label">Secret</span>
              <input className="field-input" type="password" value={webhook.secret} onChange={(e) => updateWebhook({ secret: e.target.value })} placeholder="Optional HMAC secret" style={{ width: 200 }} />
            </div>
            <div className="settings-row" style={{ alignItems: "flex-start" }}>
              <span className="settings-label">Events</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {["entry.created", "entry.updated", "entry.deleted", "timesheet.created"].map((ev) => (
                  <label key={ev} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, cursor: "pointer" }}>
                    <input type="checkbox" checked={webhook.events.includes(ev)} onChange={() => {
                      const events = webhook.events.includes(ev) ? webhook.events.filter((e) => e !== ev) : [...webhook.events, ev];
                      updateWebhook({ events });
                    }} style={{ width: 14, height: 14 }} />
                    {ev}
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
      )}

      {/* Cloud Sync */}
      {activeSection === "sync" && (
      <section className="settings-section" id="settings-sync">
        <h3 className="settings-section-title">Cloud Sync</h3>
        <p className="settings-hint">Sync your data to a remote server (Neon, Supabase, or custom REST API).</p>
        <div className="settings-row">
          <span className="settings-label">Enabled</span>
          <button className={`toggle-switch ${sync.enabled ? "on" : ""}`} onClick={() => updateSync({ enabled: !sync.enabled })} />
        </div>
        {sync.enabled && (
          <>
            <div className="settings-row">
              <span className="settings-label">API URL</span>
              <input className="field-input" value={sync.apiUrl} onChange={(e) => updateSync({ apiUrl: e.target.value })} placeholder="https://your-api.com" style={{ flex: 1 }} />
            </div>
            <div className="settings-row">
              <span className="settings-label">API Key</span>
              <input className="field-input" type="password" value={sync.apiKey} onChange={(e) => updateSync({ apiKey: e.target.value })} placeholder="Bearer token" style={{ width: 200 }} />
            </div>
            {sync.lastSyncAt && (
              <div className="settings-row">
                <span className="settings-label">Last sync</span>
                <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{new Date(sync.lastSyncAt).toLocaleString()}</span>
              </div>
            )}
          </>
        )}
      </section>
      )}


      {/* Clients */}
      {activeSection === "clients" && (
      <section className="settings-section">
        <h3 className="settings-section-title">Clients</h3>
        <p className="settings-hint">Manage clients for invoicing.</p>
        {clients.map((c) => (<div key={c.id} className="integration-block" style={{ padding: 10, marginBottom: 6 }}><div style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ flex: 1, fontWeight: 500 }}>{c.name}</span><button className="btn btn-sm btn-danger" onClick={async () => { await deleteClient(c.id); await loadClients(); }}>&times;</button></div></div>))}
        {clients.length === 0 && <div style={{ color: "var(--text-tertiary)", fontSize: 12, padding: 12 }}>No clients yet.</div>}
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}><input className="field-input" placeholder="Client name..." value={newClientName} onChange={(e) => setNewClientName(e.target.value)} style={{ flex: 1, fontSize: 12 }} /><button className="btn btn-sm btn-primary" onClick={async () => { if (newClientName.trim()) { await createClient({ name: newClientName.trim() }); setNewClientName(""); await loadClients(); } }}>Add</button></div>
      </section>
      )}

      {/* IDE */}
      {activeSection === "ide" && (
      <AutoTrackSettings />
      )}

      {/* Bug Tracker */}
      {activeSection === "bugs" && (
        <BugTracker />
      )}

      {/* Integrations */}
      {activeSection === "integrations" && (
      <section className="settings-section" id="settings-integrations">
        <h3 className="settings-section-title">Integrations</h3>
        <p className="settings-hint">Connect external services to link tasks and import data.</p>

        {/* Linear */}
        <div className="integration-block">
          <div className="integration-header">
            <span className="integration-logo"><IconLinear size={18} /> Linear</span>
            <button className={`toggle-switch ${integrations.linear.enabled ? "on" : ""}`} onClick={() => updateIntegration("linear", { enabled: !integrations.linear.enabled })} />
          </div>
          {integrations.linear.enabled && (
            <div className="integration-fields">
              <div className="settings-row">
                <span className="settings-label">API Key</span>
                <input className="field-input" type="password" value={integrations.linear.apiKey} onChange={(e) => updateIntegration("linear", { apiKey: e.target.value })} placeholder="lin_api_..." style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">Team ID <span style={{ fontWeight: 400, color: "var(--text-tertiary)", textTransform: "none", fontSize: 9 }}>(optional)</span></span>
                <input className="field-input" value={integrations.linear.teamId} onChange={(e) => updateIntegration("linear", { teamId: e.target.value })} placeholder="For task list only — not needed for URL resolve" style={{ width: 250 }} />
              </div>
            </div>
          )}
        </div>

        {/* GitHub */}
        <div className="integration-block">
          <div className="integration-header">
            <span className="integration-logo"><IconGitHub size={18} /> GitHub</span>
            <button className={`toggle-switch ${integrations.github.enabled ? "on" : ""}`} onClick={() => updateIntegration("github", { enabled: !integrations.github.enabled })} />
          </div>
          {integrations.github.enabled && (
            <div className="integration-fields">
              <div className="settings-row">
                <span className="settings-label">Token</span>
                <input className="field-input" type="password" value={integrations.github.token} onChange={(e) => updateIntegration("github", { token: e.target.value })} placeholder="ghp_..." style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">Owner / Repo <span style={{ fontWeight: 400, color: "var(--text-tertiary)", textTransform: "none", fontSize: 9 }}>(optional)</span></span>
                <input className="field-input" value={integrations.github.owner} onChange={(e) => updateIntegration("github", { owner: e.target.value })} placeholder="For task list only" style={{ width: 120 }} />
                <span style={{ color: "var(--text-tertiary)" }}>/</span>
                <input className="field-input" value={integrations.github.repo} onChange={(e) => updateIntegration("github", { repo: e.target.value })} placeholder="" style={{ width: 120 }} />
              </div>
            </div>
          )}
        </div>

        {/* Jira */}
        <div className="integration-block">
          <div className="integration-header">
            <span className="integration-logo"><IconJira size={18} /> Jira</span>
            <button className={`toggle-switch ${integrations.jira.enabled ? "on" : ""}`} onClick={() => updateIntegration("jira", { enabled: !integrations.jira.enabled })} />
          </div>
          {integrations.jira.enabled && (
            <div className="integration-fields">
              <div className="settings-row">
                <span className="settings-label">Domain</span>
                <input className="field-input" value={integrations.jira.domain} onChange={(e) => updateIntegration("jira", { domain: e.target.value })} placeholder="company.atlassian.net" style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">Email</span>
                <input className="field-input" value={integrations.jira.email} onChange={(e) => updateIntegration("jira", { email: e.target.value })} placeholder="you@company.com" style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">API Token</span>
                <input className="field-input" type="password" value={integrations.jira.apiToken} onChange={(e) => updateIntegration("jira", { apiToken: e.target.value })} placeholder="Atlassian API token" style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">Project Key <span style={{ fontWeight: 400, color: "var(--text-tertiary)", textTransform: "none", fontSize: 9 }}>(optional)</span></span>
                <input className="field-input" value={integrations.jira.projectKey} onChange={(e) => updateIntegration("jira", { projectKey: e.target.value })} placeholder="For task list only" style={{ width: 100 }} />
              </div>
            </div>
          )}
        </div>

        {/* Notion */}
        <div className="integration-block">
          <div className="integration-header">
            <span className="integration-logo"><IconNotion size={18} /> Notion</span>
            <button className={`toggle-switch ${integrations.notion.enabled ? "on" : ""}`} onClick={() => updateIntegration("notion", { enabled: !integrations.notion.enabled })} />
          </div>
          {integrations.notion.enabled && (
            <div className="integration-fields">
              <div className="settings-row">
                <span className="settings-label">API Key</span>
                <input className="field-input" type="password" value={integrations.notion.apiKey} onChange={(e) => updateIntegration("notion", { apiKey: e.target.value })} placeholder="secret_..." style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">Database ID <span style={{ fontWeight: 400, color: "var(--text-tertiary)", textTransform: "none", fontSize: 9 }}>(optional)</span></span>
                <input className="field-input" value={integrations.notion.databaseId} onChange={(e) => updateIntegration("notion", { databaseId: e.target.value })} placeholder="For task list only" style={{ width: 280 }} />
              </div>
            </div>
          )}
        </div>

        {/* Slack */}
        <div className="integration-block">
          <div className="integration-header">
            <span className="integration-logo"><IconSlack size={18} /> Slack</span>
            <button className={`toggle-switch ${integrations.slack.enabled ? "on" : ""}`} onClick={() => updateIntegration("slack", { enabled: !integrations.slack.enabled })} />
          </div>
          {integrations.slack.enabled && (
            <div className="integration-fields">
              <p className="settings-hint" style={{ margin: 0 }}>Auto-set status when timer runs. Post daily summaries to a channel.</p>
              <div className="settings-row">
                <span className="settings-label">Bot Token</span>
                <input className="field-input" type="password" value={integrations.slack.botToken} onChange={(e) => updateIntegration("slack", { botToken: e.target.value })} placeholder="xoxb-..." style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">Channel ID <span style={{ fontWeight: 400, color: "var(--text-tertiary)", textTransform: "none", fontSize: 9 }}>(optional)</span></span>
                <input className="field-input" value={integrations.slack.channelId} onChange={(e) => updateIntegration("slack", { channelId: e.target.value })} placeholder="For daily summaries" style={{ width: 200 }} />
              </div>
            </div>
          )}
        </div>

        {/* Telegram */}
        <div className="integration-block">
          <div className="integration-header">
            <span className="integration-logo"><IconTelegram size={18} /> Telegram</span>
            <button className={`toggle-switch ${integrations.telegram.enabled ? "on" : ""}`} onClick={() => updateIntegration("telegram", { enabled: !integrations.telegram.enabled })} />
          </div>
          {integrations.telegram.enabled && (
            <div className="integration-fields">
              <p className="settings-hint" style={{ margin: 0 }}>Send daily summaries and reminders via Telegram bot.</p>
              <div className="settings-row">
                <span className="settings-label">Bot Token</span>
                <input className="field-input" type="password" value={integrations.telegram.botToken} onChange={(e) => updateIntegration("telegram", { botToken: e.target.value })} placeholder="123456:ABC-DEF..." style={{ flex: 1 }} />
              </div>
              <div className="settings-row">
                <span className="settings-label">Chat ID</span>
                <input className="field-input" value={integrations.telegram.chatId} onChange={(e) => updateIntegration("telegram", { chatId: e.target.value })} placeholder="Your chat ID" style={{ width: 160 }} />
              </div>
            </div>
          )}
        </div>
      </section>
      )}

      {/* Database */}
      {activeSection === "database" && (
        <DatabaseSettings />
      )}
    </div>
  );
}

function DatabaseSettings() {
  const t = useI18n();
  const [config, setConfig] = useState<DbConfig>(loadDbConfig);
  const [status, setStatus] = useState<"idle" | "connecting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  function update(patch: Partial<DbConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  const [migrating, setMigrating] = useState(false);
  const [migrateResult, setMigrateResult] = useState("");

  async function handleTest() {
    setStatus("connecting");
    setErrorMsg("");
    const previousConfig = loadDbConfig();
    saveDbConfig(config);
    try {
      await reconnectDb();
      setStatus("success");
    } catch (e: any) {
      // Rollback: restore previous working config and reconnect
      saveDbConfig(previousConfig);
      setConfig(previousConfig);
      try { await reconnectDb(); } catch {}
      setStatus("error");
      setErrorMsg(e?.message || String(e));
    }
  }

  async function handleMigrateData() {
    setMigrating(true);
    setMigrateResult("");
    const previousConfig = loadDbConfig();
    saveDbConfig(config);
    try {
      const result = await migrateToNewBackend();
      setMigrateResult(
        `Done! ${result.projectsAdded} projects, ${result.timesheetsAdded} timesheets, ${result.entriesAdded} entries. ${result.duplicatesSkipped} duplicates skipped.`
      );
      setStatus("success");
    } catch (e: any) {
      // Rollback: restore previous working config and reconnect
      saveDbConfig(previousConfig);
      setConfig(previousConfig);
      try { await reconnectDb(); } catch {}
      setMigrateResult(`Error: ${e?.message || String(e)}`);
      setStatus("error");
    }
    setMigrating(false);
  }

  return (
    <section className="settings-section" id="settings-database">
      <h3 className="settings-section-title">{t.database}</h3>
      <p className="settings-hint">{t.databaseHint}</p>

      <div className="settings-row">
        <span className="settings-label">{t.backend}</span>
        <div className="segmented">
          <button className={`segmented-option ${config.backend === "sqlite" ? "active" : ""}`} onClick={() => update({ backend: "sqlite" })}>SQLite</button>
          <button className={`segmented-option ${config.backend === "mysql" ? "active" : ""}`} onClick={() => update({ backend: "mysql" })}>MariaDB</button>
          <button className={`segmented-option ${config.backend === "postgres" ? "active" : ""}`} onClick={() => update({ backend: "postgres" })}>PostgreSQL</button>
        </div>
      </div>

      {config.backend === "mysql" && (
        <>
          <div className="settings-row">
            <span className="settings-label">{t.host}</span>
            <input className="field-input" value={config.mysqlHost} onChange={(e) => update({ mysqlHost: e.target.value })} placeholder="localhost" style={{ width: 200 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.port}</span>
            <input className="field-input" type="number" value={config.mysqlPort} onChange={(e) => update({ mysqlPort: parseInt(e.target.value) || 3306 })} style={{ width: 80 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.user}</span>
            <input className="field-input" value={config.mysqlUser} onChange={(e) => update({ mysqlUser: e.target.value })} placeholder="root" style={{ width: 160 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.password}</span>
            <input className="field-input" type="password" value={config.mysqlPassword} onChange={(e) => update({ mysqlPassword: e.target.value })} placeholder="••••" style={{ width: 160 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.database}</span>
            <input className="field-input" value={config.mysqlDatabase} onChange={(e) => update({ mysqlDatabase: e.target.value })} placeholder="paperhours" style={{ width: 160 }} />
          </div>
        </>
      )}

      {config.backend === "postgres" && (
        <>
          <div className="settings-row">
            <span className="settings-label">{t.host}</span>
            <input className="field-input" value={config.pgHost} onChange={(e) => update({ pgHost: e.target.value })} placeholder="ep-cool-name-123.us-east-2.aws.neon.tech" style={{ flex: 1 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.port}</span>
            <input className="field-input" type="number" value={config.pgPort} onChange={(e) => update({ pgPort: parseInt(e.target.value) || 5432 })} style={{ width: 80 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.user}</span>
            <input className="field-input" value={config.pgUser} onChange={(e) => update({ pgUser: e.target.value })} placeholder="paperhours" style={{ width: 160 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.password}</span>
            <input className="field-input" type="password" value={config.pgPassword} onChange={(e) => update({ pgPassword: e.target.value })} placeholder="••••" style={{ width: 160 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.database}</span>
            <input className="field-input" value={config.pgDatabase} onChange={(e) => update({ pgDatabase: e.target.value })} placeholder="paperhours" style={{ width: 160 }} />
          </div>
          <div className="settings-row">
            <span className="settings-label">{t.ssl}</span>
            <button className={`toggle-switch ${config.pgSsl ? "on" : ""}`} onClick={() => update({ pgSsl: !config.pgSsl })} />
          </div>
        </>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button className="btn btn-sm btn-primary" onClick={handleTest}>
          {status === "connecting" ? t.connectingDb : t.testConnection}
        </button>
        <button className="btn btn-sm btn-warning" onClick={handleMigrateData} disabled={migrating}>
          {migrating ? t.migratingDb : t.switchAndMigrate}
        </button>
        {status === "success" && <span style={{ color: "var(--success)", fontSize: 12, fontWeight: 600 }}>{t.connectedDb}</span>}
        {status === "error" && <span style={{ color: "var(--danger)", fontSize: 12 }}>{errorMsg}</span>}
      </div>

      {migrateResult && (
        <p style={{ fontSize: 11, marginTop: 8, color: migrateResult.startsWith("Error") ? "var(--danger)" : "var(--success)" }}>
          {migrateResult}
        </p>
      )}

      {config.backend === "sqlite" && (
        <p className="settings-hint" style={{ marginTop: 8 }}>{t.sqliteHint} <code>pdf_generator.db</code></p>
      )}

      <p className="settings-hint" style={{ marginTop: 8 }}>
        <strong>{t.testConnection}</strong> — {t.testConnectionHint}<br />
        <strong>{t.switchAndMigrate}</strong> — {t.switchAndMigrateHint}
      </p>
    </section>
  );
}
