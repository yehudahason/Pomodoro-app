import { useTheme, useTimer } from "../ThemeProvider";
import { modeLabels } from "../types/types";
import { describeTime, formatTime } from "../utils/script";

const actions = {
  ready: "Start",
  running: "Pause",
  paused: "Resume",
  complete: "Restart",
};

// Keep the live message stable between milestones, even when a background
// tab skips several ticks. The exact countdown remains available in role=timer.
function announcementMilestone(seconds: number) {
  if (seconds > 30) return Math.ceil(seconds / 60) * 60;
  return seconds > 10 ? 30 : 10;
}

export default function Timer() {
  const { mode, breakTimes } = useTheme();
  const { status, seconds, progress, toggle, reset } = useTimer();
  const modeName = modeLabels[mode];
  const announcement = {
    ready: `${modeName} ready. ${describeTime(seconds)} remaining.`,
    running: `${modeName} timer running. ${describeTime(announcementMilestone(seconds))} or less remaining.`,
    paused: `${modeName} paused. ${describeTime(seconds)} remaining.`,
    complete: `${modeName} timer complete. You can restart it.`,
  }[status];

  return (
    <section className="timer-container" aria-label={`${modeName} timer`}>
      <svg className="timer-svg" viewBox="0 0 410 410" aria-hidden="true" focusable="false">
        <circle className="progress" cx="205" cy="205" r="164.5"
          pathLength="100" strokeDasharray="100" strokeDashoffset={100 - progress} />
      </svg>
      <div className="time-display">
        <div className="time-value" role="timer" aria-label="Time remaining" aria-live="off">
          <span aria-hidden="true">{formatTime(seconds)}</span>
          <span className="sr-only">{describeTime(seconds)}</span>
        </div>
        <button
          type="button"
          className="timer-action"
          aria-describedby="timer-keyboard-help"
          onClick={toggle}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              reset(breakTimes[mode]);
            }
          }}
        >
          {actions[status]}
        </button>
      </div>
      <span id="timer-keyboard-help" className="sr-only">Press Escape while focused to reset the timer.</span>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
    </section>
  );
}
