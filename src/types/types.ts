export type Mode = "pomodoro" | "short" | "long";
export type Color = "Cyan" | "Red" | "Purple";
export type Font = "font-p" | "font-s" | "font-m";
export type BreakTimes = {
  pomodoro: number;
  short: number;
  long: number;
};

export const modeLabels: Record<Mode, string> = {
  pomodoro: "pomodoro",
  short: "short break",
  long: "long break",
};
