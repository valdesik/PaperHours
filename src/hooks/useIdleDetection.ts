import { useEffect, useRef } from "react";

const STORAGE_KEY = "idleThresholdMinutes";
const CHECK_INTERVAL_MS = 30_000; // 30 seconds
const DEFAULT_THRESHOLD_MINUTES = 5;

function getThresholdMinutes(): number {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = Number(stored);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  return DEFAULT_THRESHOLD_MINUTES;
}

export function useIdleDetection(
  isTimerRunning: boolean,
  onIdleConfirm: (keepRunning: boolean, idleMinutes: number) => void
) {
  const lastActivityRef = useRef<number>(Date.now());
  const promptedRef = useRef(false);

  useEffect(() => {
    function resetActivity() {
      lastActivityRef.current = Date.now();
      promptedRef.current = false;
    }

    window.addEventListener("mousemove", resetActivity);
    window.addEventListener("keydown", resetActivity);

    const intervalId = setInterval(() => {
      if (!isTimerRunning || promptedRef.current) return;

      const thresholdMs = getThresholdMinutes() * 60_000;
      const idleMs = Date.now() - lastActivityRef.current;

      if (idleMs >= thresholdMs) {
        promptedRef.current = true;
        const idleMinutes = Math.floor(idleMs / 60_000);
        const keepRunning = window.confirm(
          `You've been idle for ${idleMinutes} minute${idleMinutes !== 1 ? "s" : ""}. Keep timer running?`
        );
        onIdleConfirm(keepRunning, idleMinutes);
        // Reset so we don't re-prompt immediately
        lastActivityRef.current = Date.now();
        promptedRef.current = false;
      }
    }, CHECK_INTERVAL_MS);

    return () => {
      window.removeEventListener("mousemove", resetActivity);
      window.removeEventListener("keydown", resetActivity);
      clearInterval(intervalId);
    };
  }, [isTimerRunning, onIdleConfirm]);
}
