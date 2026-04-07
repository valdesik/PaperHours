import { useState, useEffect, useCallback } from "react";
import { getAllTemplates, createTemplate, deleteTemplate, type Template } from "../../services/database";

interface Props {
  currentDescriptions: string[];
  onApply: (descriptions: string[]) => void;
}

export default function TemplatesPanel({ currentDescriptions, onApply }: Props) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [showSave, setShowSave] = useState(false);
  const [saveName, setSaveName] = useState("");

  const load = useCallback(async () => {
    setTemplates(await getAllTemplates());
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleSave() {
    if (!saveName.trim() || currentDescriptions.length === 0) return;
    await createTemplate(saveName.trim(), currentDescriptions);
    setSaveName("");
    setShowSave(false);
    await load();
  }

  async function handleDelete(id: string) {
    await deleteTemplate(id);
    await load();
  }

  return (
    <div className="templates-panel">
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>Templates</span>
        <div style={{ flex: 1 }} />
        {currentDescriptions.length > 0 && (
          <button className="btn btn-sm" onClick={() => setShowSave((v) => !v)}>
            {showSave ? "Cancel" : "Save Current"}
          </button>
        )}
      </div>

      {showSave && (
        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
          <input
            className="field-input"
            placeholder="Template name..."
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
            autoFocus
            style={{ flex: 1, fontSize: 12 }}
          />
          <button className="btn btn-sm btn-primary" onClick={handleSave} disabled={!saveName.trim()}>Save</button>
        </div>
      )}

      {templates.length === 0 && !showSave && (
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", padding: "8px 0" }}>
          No templates yet. Add entries and click "Save Current".
        </div>
      )}

      {templates.map((t) => (
        <div key={t.id} className="template-row">
          <span className="template-name">{t.name}</span>
          <span className="template-count">{t.entryDescriptions.length} rows</span>
          <button className="btn btn-sm btn-primary" onClick={() => onApply(t.entryDescriptions)}>Apply</button>
          <button className="btn btn-sm" onClick={() => handleDelete(t.id)}>&times;</button>
        </div>
      ))}
    </div>
  );
}
