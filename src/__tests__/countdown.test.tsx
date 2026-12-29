import { StrictMode } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeTime, formatTime, useCountdown } from "../utils/script";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => { vi.advanceTimersByTime(ms); });
}

function renderCountdown(minutes = 1) {
  return renderHook(() => useCountdown(minutes), { wrapper: StrictMode });
}

describe("countdown lifecycle", () => {
  it("has no active interval until started and renders the full initial circle", () => {
    const { result } = renderCountdown();
    expect(result.current).toMatchObject({ status: "ready", seconds: 60, progress: 100 });
    expect(vi.getTimerCount()).toBe(0);
    advance(5_000);
    expect(result.current.seconds).toBe(60);
    act(() => result.current.toggle());
    expect(vi.getTimerCount()).toBe(1);
    advance(30_000);
    expect(result.current).toMatchObject({ status: "running", seconds: 30, progress: 50 });
  });

  it("preserves elapsed fractional seconds across repeated pauses and resumes", () => {
    const { result } = renderCountdown();
    act(() => result.current.toggle());
    advance(750);
    act(() => result.current.toggle());
    expect(result.current.seconds).toBe(60);
    expect(result.current.status).toBe("paused");
    expect(vi.getTimerCount()).toBe(0);
    advance(8_000);
    expect(result.current.seconds).toBe(60);
    act(() => result.current.toggle());
    advance(250);
    expect(result.current.seconds).toBe(59);
    act(() => result.current.toggle());
    advance(5_000);
    expect(result.current.seconds).toBe(59);
    act(() => result.current.toggle());
    advance(1_000);
    expect(result.current.seconds).toBe(58);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("clears the interval on completion and stays at zero until restarted", () => {
    const { result } = renderCountdown();
    act(() => result.current.toggle());
    advance(59_000);
    expect(result.current.seconds).toBe(1);
    expect(result.current.progress).toBeCloseTo(100 / 60);
    advance(1_000);
    expect(result.current).toMatchObject({ status: "complete", seconds: 0, progress: 100 });
    expect(vi.getTimerCount()).toBe(0);
    advance(10_000);
    expect(result.current.seconds).toBe(0);
    act(() => result.current.toggle());
    expect(result.current).toMatchObject({ status: "running", seconds: 60, progress: 100 });
    advance(1_000);
    expect(result.current.seconds).toBe(59);
  });

  it("completes instead of pausing when the deadline has already elapsed between ticks", () => {
    const { result } = renderCountdown();
    act(() => result.current.toggle());
    vi.setSystemTime(Date.now() + 61_000);
    act(() => result.current.toggle());
    expect(result.current).toMatchObject({ status: "complete", seconds: 0, progress: 100 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("catches up through visibilitychange when an entire session expires in the background", () => {
    const { result } = renderCountdown();
    act(() => result.current.toggle());
    vi.setSystemTime(Date.now() + 120_000);
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(result.current).toMatchObject({ status: "complete", seconds: 0, progress: 100 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resets a running timer to the new duration without leaking its interval or old deadline", () => {
    const { result } = renderCountdown();
    act(() => result.current.toggle());
    advance(10_000);
    act(() => result.current.reset(2));
    expect(result.current).toMatchObject({ status: "ready", seconds: 120, progress: 100 });
    expect(vi.getTimerCount()).toBe(0);
    act(() => result.current.toggle());
    advance(60_000);
    expect(result.current).toMatchObject({ status: "running", seconds: 60, progress: 50 });
    expect(vi.getTimerCount()).toBe(1);
  });

  it("removes the interval and visibility listener on unmount", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    try {
      const { result, unmount } = renderCountdown();
      act(() => result.current.toggle());
      const listener = add.mock.calls.find(([type]) => type === "visibilitychange")?.[1];
      expect(listener).toBeDefined();
      expect(vi.getTimerCount()).toBe(1);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
      expect(remove).toHaveBeenCalledWith("visibilitychange", listener);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });
});

describe("visual and screen-reader time formatting", () => {
  it.each([
    [0, "00:00", "0 seconds"],
    [1, "00:01", "1 second"],
    [59, "00:59", "59 seconds"],
    [60, "01:00", "1 minute"],
    [61, "01:01", "1 minute and 1 second"],
    [119, "01:59", "1 minute and 59 seconds"],
    [121, "02:01", "2 minutes and 1 second"],
    [3600, "60:00", "60 minutes"],
  ] as const)("formats %i seconds", (seconds, visual, spoken) => {
    expect(formatTime(seconds)).toBe(visual);
    expect(describeTime(seconds)).toBe(spoken);
  });
});
