import { useCallback, useEffect, useMemo, useState } from "react";

type TimerStatus = "ready" | "running" | "paused" | "complete";

type Countdown = {
  durationMs: number;
  remainingMs: number;
  deadline: number | null;
  status: TimerStatus;
};

function initialTimer(minutes: number): Countdown {
  const durationMs = minutes * 60_000;
  return { durationMs, remainingMs: durationMs, deadline: null, status: "ready" };
}

function updateCountdown(timer: Countdown, now: number): Countdown {
  if (timer.deadline === null) return timer;
  const remainingMs = Math.max(0, timer.deadline - now);
  if (remainingMs === 0) {
    return { ...timer, remainingMs: 0, deadline: null, status: "complete" };
  }
  return { ...timer, remainingMs };
}

// A deadline, rather than counting interval callbacks, lets the timer catch up
// when a background tab or a busy browser delays a tick.
export function useCountdown(initialMinutes: number) {
  const [timer, setTimer] = useState(() => initialTimer(initialMinutes));

  useEffect(() => {
    if (timer.deadline === null) return;
    const tick = () => {
      const now = Date.now();
      setTimer((current) => {
        const updated = updateCountdown(current, now);
        // Only redraw the visible countdown when its displayed second changes.
        if (
          updated.status === current.status &&
          Math.ceil(updated.remainingMs / 1000) === Math.ceil(current.remainingMs / 1000)
        ) return current;
        return updated;
      });
    };
    const interval = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timer.deadline]);

  const reset = useCallback((minutes: number) => {
    setTimer(initialTimer(minutes));
  }, []);

  const toggle = useCallback(() => {
    const now = Date.now();
    setTimer((current) => {
      if (current.status === "running") {
        const updated = updateCountdown(current, now);
        if (updated.status === "complete") return updated;
        return { ...updated, deadline: null, status: "paused" };
      }
      const remainingMs =
        current.status === "complete" ? current.durationMs : current.remainingMs;
      return { ...current, remainingMs, deadline: now + remainingMs, status: "running" };
    });
  }, []);

  return useMemo(() => ({
    status: timer.status,
    seconds: Math.ceil(timer.remainingMs / 1000),
    // The completed design shows a full ring and a Restart action.
    progress: timer.status === "complete" ? 100 : (timer.remainingMs / timer.durationMs) * 100,
    reset,
    toggle,
  }), [timer, reset, toggle]);
}

export function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function describeTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  const parts = [];
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? "" : "s"}`);
  if (remainder || !minutes) parts.push(`${remainder} second${remainder === 1 ? "" : "s"}`);
  return parts.join(" and ");
}
