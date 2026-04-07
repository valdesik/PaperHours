import { createPortal } from "react-dom";

const shortcuts = [
  { keys: ["Cmd", "K"], desc: "Command palette" },
  { keys: ["Cmd", "F"], desc: "Global search" },
  { keys: ["Cmd", "\\"], desc: "Toggle sidebar" },
  { keys: ["Cmd", "S"], desc: "Generate PDF" },
  { keys: ["Cmd", "D"], desc: "Add new entry" },
  { keys: ["Cmd", "Shift", "V"], desc: "Paste from clipboard" },
  { keys: ["Cmd", "E"], desc: "Export database" },
  { keys: ["Cmd", "I"], desc: "Import database" },
  { keys: ["Cmd", "Z"], desc: "Undo" },
  { keys: ["Cmd", "Shift", "Z"], desc: "Redo" },
  { keys: ["\u2191", "\u2193"], desc: "Navigate timesheets" },
  { keys: ["?"], desc: "This help" },
  { keys: ["Esc"], desc: "Close dialogs" },
  { keys: ["Double-click"], desc: "Edit entry" },
  { keys: ["Right-click"], desc: "Context menu" },
];

interface Props {
  onClose: () => void;
}

export default function ShortcutsHelp({ onClose }: Props) {
  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="shortcuts-panel" onClick={(e) => e.stopPropagation()}>
        <div className="shortcuts-header">
          <h3 className="shortcuts-title">Keyboard Shortcuts</h3>
          <button className="pm-close-btn" onClick={onClose}>&times;</button>
        </div>
        <div className="shortcuts-list">
          {shortcuts.map((s, i) => (
            <div key={i} className="shortcuts-row">
              <div className="shortcuts-keys">
                {s.keys.map((k, j) => (
                  <span key={j}>
                    <kbd className="shortcuts-kbd">{k}</kbd>
                    {j < s.keys.length - 1 && <span className="shortcuts-plus">+</span>}
                  </span>
                ))}
              </div>
              <span className="shortcuts-desc">{s.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
