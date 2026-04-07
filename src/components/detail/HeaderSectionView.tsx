import { useRef } from "react";
import type { Timesheet, Project } from "../../types/models";
import { useI18n } from "../../i18n";
import { formatDateForInput } from "../../services/formatDate";

interface Props {
  timesheet: Timesheet;
  projects: Project[];
  onUpdate: (data: Partial<Timesheet>) => void;
}

export default function HeaderSectionView({ timesheet, projects, onUpdate }: Props) {
  const t = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleLogoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      // Store full data URL (data:image/...;base64,...)
      const dataUrl = reader.result as string;
      onUpdate({ logoData: dataUrl });
      localStorage.setItem("lastLogoData", dataUrl);
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveLogo() {
    onUpdate({ logoData: null });
  }


  return (
    <div className="header-section">
      <div>
        <div
          className="logo-area"
          onClick={() => fileInputRef.current?.click()}
        >
          {timesheet.logoData ? (
            <img src={timesheet.logoData.startsWith("data:") ? timesheet.logoData : `data:image/png;base64,${timesheet.logoData}`} alt="Logo" />
          ) : (
            <span className="logo-placeholder">{t.logo}</span>
          )}
        </div>
        {timesheet.logoData && (
          <button
            className="btn btn-sm"
            style={{ width: 80, marginTop: 4, fontSize: 10 }}
            onClick={handleRemoveLogo}
          >
            {t.remove}
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={handleLogoSelect}
        />
      </div>

      <div className="header-fields">
        <div className="field-row">
          <span className="field-label">{t.project}</span>
          <select
            className="field-select"
            value={timesheet.projectId ?? ""}
            onChange={(e) =>
              onUpdate({ projectId: e.target.value || null })
            }
          >
            <option value="">{t.noProject}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field-row">
          <span className="field-label">{t.author}</span>
          <input
            className="field-input"
            value={timesheet.personName}
            placeholder={t.yourName}
            onChange={(e) => {
              onUpdate({ personName: e.target.value });
              localStorage.setItem("lastPersonName", e.target.value);
            }}
          />
        </div>
        <div className="field-row">
          <span className="field-label">{t.position}</span>
          <input
            className="field-input"
            value={timesheet.position}
            placeholder={t.positionTitle}
            onChange={(e) => {
              onUpdate({ position: e.target.value });
              localStorage.setItem("lastPosition", e.target.value);
            }}
          />
        </div>
        <div className="field-row">
          <span className="field-label">{t.period}</span>
          <input
            type="date"
            className="field-input"
            value={formatDateForInput(timesheet.periodFrom)}
            onChange={(e) =>
              onUpdate({ periodFrom: new Date(e.target.value).toISOString() })
            }
          />
          <span style={{ color: "var(--text-secondary)" }}>{t.to}</span>
          <input
            type="date"
            className="field-input"
            value={formatDateForInput(timesheet.periodTo)}
            onChange={(e) =>
              onUpdate({ periodTo: new Date(e.target.value).toISOString() })
            }
          />
        </div>
      </div>
    </div>
  );
}
