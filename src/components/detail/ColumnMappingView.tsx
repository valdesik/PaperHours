import { useState, useEffect } from "react";
import type { RawTableData } from "../../services/clipboardParser";
import { autoDetectColumns } from "../../services/clipboardParser";
import { useI18n } from "../../i18n";

interface Props {
  data: RawTableData;
  onConfirm: (dateCol: number, descCol: number, hoursCol: number) => void;
  onCancel: () => void;
}

export default function ColumnMappingView({ data, onConfirm, onCancel }: Props) {
  const t = useI18n();
  const [dateCol, setDateCol] = useState(0);
  const [descCol, setDescCol] = useState(1);
  const [hoursCol, setHoursCol] = useState(2);

  useEffect(() => {
    const detected = autoDetectColumns(data);
    if (detected) {
      setDateCol(detected.dateCol);
      setDescCol(detected.descCol);
      setHoursCol(detected.hoursCol);
    }
  }, [data]);

  const previewRows = data.rows.slice(0, 3);
  const hasConflict =
    dateCol === descCol || dateCol === hoursCol || descCol === hoursCol;

  function colColor(idx: number): string {
    if (idx === dateCol) return "rgba(0, 122, 255, 0.15)";
    if (idx === descCol) return "rgba(52, 199, 89, 0.15)";
    if (idx === hoursCol) return "rgba(255, 149, 0, 0.15)";
    return "transparent";
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{t.mapColumns}</h3>

        <table className="mapping-preview">
          <thead>
            <tr>
              {data.headers.map((h, i) => (
                <th key={i} style={{ background: colColor(i) }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previewRows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{ background: colColor(ci) }}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mapping-selectors">
          <div className="mapping-selector">
            <label style={{ color: "#007AFF" }}>{t.dateColumn}</label>
            <select value={dateCol} onChange={(e) => setDateCol(+e.target.value)}>
              {data.headers.map((h, i) => (
                <option key={i} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </div>
          <div className="mapping-selector">
            <label style={{ color: "#34C759" }}>{t.descriptionColumn}</label>
            <select value={descCol} onChange={(e) => setDescCol(+e.target.value)}>
              {data.headers.map((h, i) => (
                <option key={i} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </div>
          <div className="mapping-selector">
            <label style={{ color: "#FF9500" }}>{t.hoursColumn}</label>
            <select
              value={hoursCol}
              onChange={(e) => setHoursCol(+e.target.value)}
            >
              {data.headers.map((h, i) => (
                <option key={i} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasConflict && (
          <p style={{ color: "var(--danger)", marginBottom: 12, fontSize: 12 }}>
            {t.uniqueColumns}
          </p>
        )}

        <div className="modal-actions">
          <button className="btn" onClick={onCancel}>
            {t.cancel}
          </button>
          <button
            className="btn btn-primary"
            disabled={hasConflict}
            onClick={() => onConfirm(dateCol, descCol, hoursCol)}
          >
            {t.import_}
          </button>
        </div>
      </div>
    </div>
  );
}
