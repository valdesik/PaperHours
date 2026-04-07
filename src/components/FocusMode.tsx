import { createPortal } from "react-dom";
import { useTimer } from "../hooks/useTimer";
import { formatHours } from "../services/formatHours";

interface Props {
  onClose: () => void;
  onAddEntry: (desc: string, hours: number) => void;
}

export default function FocusMode({ onClose, onAddEntry }: Props) {
  const timer = useTimer();

  function handleAdd() {
    const result = timer.getResult();
    if (result) {
      onAddEntry(result.description, result.hours);
    }
    onClose();
  }

  return createPortal(
    <div className="focus-overlay">
      <button className="focus-close" onClick={onClose}>&times;</button>

      <div className="focus-content">
        {/* Phase badge for pomodoro */}
        {timer.mode === "pomodoro" && (
          <div className={`focus-phase ${timer.pomodoroPhase === "break" ? "focus-break" : ""}`}>
            {timer.pomodoroPhase === "work" ? "WORK" : "BREAK"}
            {timer.pomodoroCount > 0 && ` #${timer.pomodoroCount}`}
          </div>
        )}

        {/* Big timer */}
        <div className={`focus-time ${timer.isRunning && !timer.isPaused ? "focus-time-running" : ""}`}>
          {timer.formattedElapsed}
        </div>

        {timer.roundedHours > 0 && timer.mode === "normal" && (
          <div className="focus-hours">= {formatHours(timer.roundedHours)}h</div>
        )}

        {/* Description */}
        <input
          className="focus-input"
          placeholder="What are you working on?"
          value={timer.description}
          onChange={(e) => timer.setDescription(e.target.value)}
          autoFocus
        />

        {/* Controls */}
        <div className="focus-controls">
          {timer.isRunning && !timer.isPaused ? (
            <button className="focus-btn focus-btn-warning" onClick={timer.pause}>Pause</button>
          ) : timer.isPaused ? (
            <>
              <button className="focus-btn focus-btn-success" onClick={timer.start}>Resume</button>
              {timer.roundedHours > 0 && timer.description.trim() && (
                <button className="focus-btn focus-btn-primary" onClick={handleAdd}>Add Entry</button>
              )}
              <button className="focus-btn" onClick={() => { timer.reset(); }}>Discard</button>
            </>
          ) : (
            <button className="focus-btn focus-btn-success" onClick={timer.start}>Start</button>
          )}
        </div>

        {/* Mode toggle */}
        <div className="focus-mode-toggle">
          <div className="segmented">
            <button
              className={`segmented-option ${timer.mode === "normal" ? "active" : ""}`}
              onClick={() => timer.toggleMode("normal")}
            >
              Timer
            </button>
            <button
              className={`segmented-option ${timer.mode === "pomodoro" ? "active" : ""}`}
              onClick={() => timer.toggleMode("pomodoro")}
            >
              Pomodoro
            </button>
          </div>
        </div>
      </div>

      <div className="focus-hint">Press Esc to exit</div>
    </div>,
    document.body
  );
}
