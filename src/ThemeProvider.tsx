import { createContext, useCallback, useContext, useMemo, useState } from "react";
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
};

export const ThemeContext = createContext<ThemeState | null>(null);
const TimerContext = createContext<ReturnType<typeof useCountdown> | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}

export function useTimer() {
  const context = useContext(TimerContext);
  if (!context) throw new Error("useTimer must be used within ThemeProvider");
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
  const { reset } = timer;

  const selectMode = useCallback((nextMode: Mode) => {
    setMode(nextMode);
    reset(breakTimes[nextMode]);
  }, [breakTimes, reset]);

  const applySettings = useCallback((nextColor: Color, nextFont: Font, times: BreakTimes) => {
    setColor(nextColor);
    setFont(nextFont);
    setBreakTimes(times);
    setMode("pomodoro");
    reset(times.pomodoro);
    setShowSetting(false);
  }, [reset]);

  // Countdown ticks must not change the value seen by layout/preferences consumers.
  const theme = useMemo(() => ({
    color, font, showSetting, setShowSetting, breakTimes, mode,
    selectMode, applySettings,
  }), [color, font, showSetting, breakTimes, mode, selectMode, applySettings]);

  return (
    <ThemeContext.Provider value={theme}>
      <TimerContext.Provider value={timer}>{children}</TimerContext.Provider>
    </ThemeContext.Provider>
  );
}
