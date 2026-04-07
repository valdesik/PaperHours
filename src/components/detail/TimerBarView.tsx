import { useState, useRef } from "react";
import { formatHours } from "../../services/formatHours";
import { useI18n } from "../../i18n";
import type { TimerMode, PomodoroPhase } from "../../hooks/useTimer";

interface Props {
  isRunning: boolean;
  isPaused: boolean;
  formattedElapsed: string;
  roundedHours: number;
  description: string;
  mode: TimerMode;
  pomodoroPhase: PomodoroPhase;
  pomodoroCount: number;
  onDescriptionChange: (val: string) => void;
  onStart: () => void;
  onPause: () => void;
  onAddEntry: () => void;
  onReset: () => void;
  onToggleMode: (m: TimerMode) => void;
}

export default function TimerBarView({
  isRunning,
  isPaused,
  formattedElapsed,
  roundedHours,
  description,
  mode,
  pomodoroPhase,
  pomodoroCount,
  onDescriptionChange,
  onStart,
  onPause,
  onAddEntry,
  onReset,
  onToggleMode,
}: Props) {
  const t = useI18n();
  const hasTime = roundedHours > 0;
  const showAddButton = isPaused && hasTime;
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleAddEntry() {
    if (!description.trim()) {
      setShake(true);
      inputRef.current?.focus();
      setTimeout(() => setShake(false), 500);
      return;
    }
    onAddEntry();
  }

  return (
    <div className="timer-bar">
      {/* Mode toggle */}
      <div className="segmented" style={{ flexShrink: 0 }}>
        <button
          className={`segmented-option ${mode === "normal" ? "active" : ""}`}
          onClick={() => onToggleMode("normal")}
          style={{ fontSize: 10, padding: "3px 8px" }}
        >
          Timer
        </button>
        <button
          className={`segmented-option ${mode === "pomodoro" ? "active" : ""}`}
          onClick={() => onToggleMode("pomodoro")}
          style={{ fontSize: 10, padding: "3px 8px" }}
        >
          Pomo
        </button>
      </div>

      {/* Phase indicator for pomodoro */}
      {mode === "pomodoro" && (
        <span className={`pomo-phase ${pomodoroPhase === "break" ? "pomo-break" : ""}`}>
          {pomodoroPhase === "work" ? "WORK" : "BREAK"}
          {pomodoroCount > 0 && <span className="pomo-count">#{pomodoroCount}</span>}
        </span>
      )}

      <span className={`timer-display ${isRunning && !isPaused ? "running" : ""}`}>
        {formattedElapsed}
      </span>

      {hasTime && mode === "normal" && (
        <span style={{ fontSize: 11, color: "var(--text-secondary)", minWidth: 40 }}>
          = {formatHours(roundedHours)}h
        </span>
      )}

      <input
        ref={inputRef}
        className={`timer-input ${shake ? "timer-input-shake" : ""}`}
        placeholder={isPaused && !description.trim() ? t.describeWork : t.whatWorking}
        value={description}
        onChange={(e) => onDescriptionChange(e.target.value)}
        style={shake ? { borderColor: "var(--danger)" } : undefined}
      />

      {isRunning && !isPaused ? (
        <button className="btn btn-warning" onClick={onPause}>{t.pause}</button>
      ) : isPaused ? (
        <>
          <button className="btn btn-success" onClick={onStart}>{t.resume}</button>
          {showAddButton && (
            <button className="btn btn-primary" onClick={handleAddEntry}>{t.addEntry}</button>
          )}
          <button className="btn" onClick={onReset}>{t.discard}</button>
        </>
      ) : (
        <button className="btn btn-success" onClick={onStart}>{t.start}</button>
      )}
    </div>
  );
}
