import { useState, useRef, useCallback, useEffect } from "react";

export type TimerMode = "normal" | "pomodoro";
export type PomodoroPhase = "work" | "break";

const POMODORO_WORK = 25 * 60; // 25 min
const POMODORO_BREAK = 5 * 60; // 5 min

export function useTimer() {
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<TimerMode>(
    () => (localStorage.getItem("timerMode") as TimerMode) || "normal"
  );
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>("work");
  const [pomodoroCount, setPomodoroCount] = useState(0);

  const startTimeRef = useRef<Date | null>(null);
  const accumulatedRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const pomodoroLimit = pomodoroPhase === "work" ? POMODORO_WORK : POMODORO_BREAK;

  const formattedElapsed = (() => {
    if (mode === "pomodoro") {
      // Show countdown
      const remaining = Math.max(0, pomodoroLimit - elapsedSeconds);
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    const h = Math.floor(elapsedSeconds / 3600);
    const m = Math.floor((elapsedSeconds % 3600) / 60);
    const s = elapsedSeconds % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  })();

  const elapsedHours = elapsedSeconds / 3600;

  const roundedHours = (() => {
    if (elapsedSeconds === 0) return 0;
    let rounded = Math.round(elapsedHours * 4) / 4;
    if (rounded < 0.25) rounded = 0.25;
    return rounded;
  })();

  function startInterval() {
    intervalRef.current = setInterval(() => {
      if (startTimeRef.current) {
        const running = Math.floor(
          (Date.now() - startTimeRef.current.getTime()) / 1000
        );
        setElapsedSeconds(accumulatedRef.current + running);
      }
    }, 1000);
  }

  // Check pomodoro phase completion
  useEffect(() => {
    if (mode !== "pomodoro" || !isRunning || isPaused) return;
    if (elapsedSeconds >= pomodoroLimit) {
      // Phase done
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      startTimeRef.current = null;

      if (pomodoroPhase === "work") {
        setPomodoroCount((c) => c + 1);
        // Auto-pause, switch to break
        setPomodoroPhase("break");
        setIsRunning(false);
        setIsPaused(false);
        setElapsedSeconds(0);
        accumulatedRef.current = 0;
        // Play notification sound
        try { new Audio("data:audio/wav;base64,UklGRl9vT19teleVkYXRh").play(); } catch {}
      } else {
        // Break done, back to work
        setPomodoroPhase("work");
        setIsRunning(false);
        setIsPaused(false);
        setElapsedSeconds(0);
        accumulatedRef.current = 0;
      }
    }
  }, [elapsedSeconds, mode, isRunning, isPaused, pomodoroLimit, pomodoroPhase]);

  const start = useCallback(() => {
    if (isRunning && !isPaused) return;

    if (isPaused) {
      startTimeRef.current = new Date();
      setIsPaused(false);
      setIsRunning(true);
      startInterval();
    } else {
      startTimeRef.current = new Date();
      accumulatedRef.current = 0;
      setIsRunning(true);
      setIsPaused(false);
      setElapsedSeconds(0);
      startInterval();
    }
  }, [isRunning, isPaused]);

  const pause = useCallback(() => {
    if (!isRunning || isPaused) return;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (startTimeRef.current) {
      accumulatedRef.current += Math.floor(
        (Date.now() - startTimeRef.current.getTime()) / 1000
      );
    }
    startTimeRef.current = null;
    setIsPaused(true);
  }, [isRunning, isPaused]);

  const getResult = useCallback((): {
    startDate: Date;
    hours: number;
    description: string;
  } | null => {
    if (elapsedSeconds === 0) return null;

    const hours = roundedHours;
    const desc = description;
    const startDate = new Date();

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsRunning(false);
    setIsPaused(false);
    setElapsedSeconds(0);
    accumulatedRef.current = 0;
    startTimeRef.current = null;

    return { startDate, hours, description: desc };
  }, [elapsedSeconds, roundedHours, description]);

  const reset = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsRunning(false);
    setIsPaused(false);
    setElapsedSeconds(0);
    setDescription("");
    accumulatedRef.current = 0;
    startTimeRef.current = null;
    setPomodoroPhase("work");
  }, []);

  const toggleMode = useCallback((m: TimerMode) => {
    reset();
    setMode(m);
    localStorage.setItem("timerMode", m);
  }, [reset]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return {
    isRunning,
    isPaused,
    elapsedSeconds,
    description,
    setDescription,
    formattedElapsed,
    roundedHours,
    mode,
    pomodoroPhase,
    pomodoroCount,
    toggleMode,
    start,
    pause,
    getResult,
    reset,
  };
}
