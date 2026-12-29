import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { Color, Font, BreakTimes, Mode } from "./types/types";
import { useCountdown } from "./utils/script";

type ThemeState = {
  color: Color;
  font: Font;
  showSetting: boolean;
  setShowSetting: (show: boolean) => void;
  breakTimes: BreakTimes;
  mode: Mode;
  selectMode: (mode: Mode) => void;
  applySettings: (color: Color, font: Font, times: BreakTimes) => void;
  timer: ReturnType<typeof useCountdown>;
};

export const ThemeContext = createContext<ThemeState | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [color, setColor] = useState<Color>("Red");
  const [mode, setMode] = useState<Mode>("pomodoro");
  const [font, setFont] = useState<Font>("font-p");
  const [showSetting, setShowSetting] = useState(false);
  const [breakTimes, setBreakTimes] = useState<BreakTimes>({
    pomodoro: 25,
    short: 5,
    long: 15,
  });
  const timer = useCountdown(breakTimes.pomodoro);

  function selectMode(nextMode: Mode) {
    setMode(nextMode);
    timer.reset(breakTimes[nextMode]);
  }

  function applySettings(nextColor: Color, nextFont: Font, times: BreakTimes) {
    setColor(nextColor);
    setFont(nextFont);
    setBreakTimes(times);
    setMode("pomodoro");
    timer.reset(times.pomodoro);
    setShowSetting(false);
  }

  return (
    <ThemeContext.Provider value={{
      color, font, showSetting, setShowSetting, breakTimes, mode,
      selectMode, applySettings, timer,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}
