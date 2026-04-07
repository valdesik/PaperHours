import { useState, useEffect, useCallback } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import type { Timesheet, TimeEntry, AppLanguage } from "../../types/models";
import { renderPDF } from "../../services/pdfRenderer";
import { useI18n } from "../../i18n";

interface Props {
  timesheet: Timesheet;
  entries: TimeEntry[];
  onClose: () => void;
}

export default function PDFPreviewView({ timesheet, entries, onClose }: Props) {
  const t = useI18n();
  const [language, setLanguage] = useState<AppLanguage>(
    (timesheet.language as AppLanguage) || "en"
  );
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("pdfDarkMode") === "true"
  );
  const [showSignature, setShowSignature] = useState(
    localStorage.getItem("pdfShowSignature") === "true"
  );
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);

  const generate = useCallback(async () => {
    const bytes = await renderPDF(timesheet, entries, language, darkMode, { showSignature });
    setPdfBytes(bytes);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    setPdfUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  }, [timesheet, entries, language, darkMode, showSignature]);

  useEffect(() => {
    generate();
    return () => {
      setPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [generate]);

  async function handleSave() {
    if (!pdfBytes) return;
    const sanitized = (timesheet.fileName || "timesheet").replace(
      /[^a-zA-Z0-9._\- ]/g,
      ""
    );
    const path = await save({
      defaultPath: `${sanitized}.pdf`,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (path) {
      await writeFile(path, pdfBytes);
    }
  }

  async function handleEmail() {
    if (!pdfBytes) return;
    // Save to temp then prompt user
    const sanitized = (timesheet.fileName || "timesheet").replace(/[^a-zA-Z0-9._\- ]/g, "");
    const path = await save({
      defaultPath: `${sanitized}.pdf`,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!path) return;
    await writeFile(path, pdfBytes);
    // Open mailto with subject
    const subject = encodeURIComponent(`Timesheet: ${timesheet.personName || timesheet.fileName || "Timesheet"}`);
    const body = encodeURIComponent(`Please find the timesheet attached.\n\nFile saved at: ${path}`);
    window.open(`mailto:?subject=${subject}&body=${body}`, "_blank");
  }

  return (
    <div className="pdf-preview-overlay" onClick={onClose}>
      <div className="pdf-preview-content" onClick={(e) => e.stopPropagation()}>
        <div className="pdf-preview-toolbar">
          <div className="segmented">
            <button
              className={`segmented-option ${language === "en" ? "active" : ""}`}
              onClick={() => setLanguage("en")}
            >
              {t.english}
            </button>
            <button
              className={`segmented-option ${language === "no" ? "active" : ""}`}
              onClick={() => setLanguage("no")}
            >
              {t.norwegian}
            </button>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
            {t.dark}
            <button
              className={`toggle-switch ${darkMode ? "on" : ""}`}
              onClick={() => {
                setDarkMode((v) => {
                  localStorage.setItem("pdfDarkMode", String(!v));
                  return !v;
                });
              }}
            />
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
            {t.signature}
            <button
              className={`toggle-switch ${showSignature ? "on" : ""}`}
              onClick={() => {
                setShowSignature((v) => {
                  localStorage.setItem("pdfShowSignature", String(!v));
                  return !v;
                });
              }}
            />
          </label>

          <span className="spacer" />

          <button className="btn" onClick={handleEmail} title="Save and open email client">
            Email
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            {t.savePDF}
          </button>
          <button className="btn" onClick={onClose}>
            {t.close}
          </button>
        </div>
        <div className="pdf-preview-body">
          {pdfUrl && <iframe src={pdfUrl} title={t.pdfPreview} />}
        </div>
      </div>
    </div>
  );
}
