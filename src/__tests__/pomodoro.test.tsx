/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { ThemeProvider, useTheme, useTimer } from "../ThemeProvider";

// jsdom does not implement the native dialog top layer. These methods let the
// component's application-level lifecycle be tested; keyboard containment
// and native Escape behavior still need verification in an actual browser.
beforeEach(() => {
  vi.useFakeTimers();
  if (!HTMLDialogElement.prototype.showModal) {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value(this: HTMLDialogElement) { this.setAttribute("open", ""); },
    });
  }
  if (!HTMLDialogElement.prototype.close) {
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value(this: HTMLDialogElement) { this.removeAttribute("open"); },
    });
  }
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderApp() {
  return render(<StrictMode><MemoryRouter><App /></MemoryRouter></StrictMode>);
}

function advance(ms: number) {
  act(() => { vi.advanceTimersByTime(ms); });
}

function openSettings() {
  const opener = screen.getByRole("button", { name: "Open settings" });
  opener.focus();
  fireEvent.click(opener);
  return screen.getByRole("dialog", { name: "Settings" });
}

describe("context render isolation", () => {
  function renderConsumers() {
    const themeRender = vi.fn();
    const timerRender = vi.fn();

    function ThemeConsumer() {
      const theme = useTheme();
      themeRender(theme);
      return <button onClick={() => theme.setShowSetting(true)}>Open preferences</button>;
    }

    function TimerConsumer() {
      const timer = useTimer();
      timerRender(timer);
      return <button onClick={timer.toggle}>Countdown: {timer.seconds}</button>;
    }

    render(<StrictMode><ThemeProvider><ThemeConsumer /><TimerConsumer /></ThemeProvider></StrictMode>);
    return { themeRender, timerRender };
  }

  it("does not rerender preference consumers when the timer starts or ticks", () => {
    const { themeRender, timerRender } = renderConsumers();
    const themeRenders = themeRender.mock.calls.length;
    const timerRenders = timerRender.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Countdown: 1500" }));
    advance(3_000);

    expect(screen.getByRole("button", { name: "Countdown: 1497" })).toBeInTheDocument();
    expect(timerRender.mock.calls.length).toBeGreaterThan(timerRenders);
    expect(themeRender).toHaveBeenCalledTimes(themeRenders);
  });

  it("does not rerender timer-only consumers when the settings visibility changes", () => {
    const { themeRender, timerRender } = renderConsumers();
    const themeRenders = themeRender.mock.calls.length;
    const timerRenders = timerRender.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Open preferences" }));

    expect(themeRender.mock.calls.length).toBeGreaterThan(themeRenders);
    expect(themeRender.mock.lastCall?.[0].showSetting).toBe(true);
    expect(timerRender).toHaveBeenCalledTimes(timerRenders);
  });
});

describe("timer and accessibility", () => {
  it("renders the controls and surfaces protected by the contrast declaration tests", () => {
    const { container } = renderApp();
    for (const selector of [
      ".app-wrapper.theme-red", ".mode-group .btn[aria-pressed=\"true\"]",
      ".mode-group .btn[aria-pressed=\"false\"]", ".timer-container .time-value",
      ".timer-container .timer-action", ".timer-container .progress",
    ]) {
      expect(container.querySelector(selector), selector).toBeInTheDocument();
    }

    const dialog = openSettings();
    for (const selector of [
      ".settings-content .input-group label", '.settings-content input[type="number"]',
      ".settings-content .btn-apply", ".font-option input:checked + span",
      ".font-option input:not(:checked) + span",
    ]) {
      expect(dialog.querySelector(selector), selector).toBeInTheDocument();
    }
  });

  it("exposes the selected mode, native button and readable timer", () => {
    renderApp();
    expect(screen.getByRole("heading", { name: "pomodoro", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "pomodoro" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "short break" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("timer")).toHaveTextContent("25 minutes");
    expect(screen.getByRole("timer")).toHaveAttribute("aria-live", "off");
    expect(screen.getByRole("timer").closest(".time-display")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toHaveAttribute("type", "button");
  });

  it("keeps focus on the timer button as its accessible action changes", () => {
    renderApp();
    const button = screen.getByRole("button", { name: "Start" });
    button.focus();
    expect(button).toHaveAccessibleDescription("Press Escape while focused to reset the timer.");
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Pause" })).toHaveFocus();
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Resume" })).toHaveFocus();
    fireEvent.keyDown(button, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
  });

  it("starts, pauses, resumes, and announces transitions without announcing every tick", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("timer running");
    const runningMessage = status.textContent;
    advance(2_000);
    expect(screen.getByRole("timer")).toHaveTextContent("24:58");
    expect(status.textContent).toBe(runningMessage);

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(status).toHaveTextContent("paused. 24 minutes and 58 seconds");
    advance(5_000);
    expect(screen.getByRole("timer")).toHaveTextContent("24:58");
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    advance(1_000);
    expect(screen.getByRole("timer")).toHaveTextContent("24:57");
  });

  it("announces minute milestones politely and keeps the live message stable between them", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("25 minutes or less remaining");
    const message = status.textContent;
    advance(59_000);
    expect(status.textContent).toBe(message);
    advance(1_000);
    expect(status).toHaveTextContent("24 minutes or less remaining");
    advance(1_000);
    expect(status).toHaveTextContent("24 minutes or less remaining");
    expect(screen.getByRole("timer")).toHaveTextContent("23 minutes and 59 seconds");
  });

  it("announces the final 30 and 10 second milestones and completion only once per state", () => {
    renderApp();
    const dialog = openSettings();
    fireEvent.change(within(dialog).getByRole("spinbutton", { name: "pomodoro" }), { target: { value: "1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const status = screen.getByRole("status");
    advance(29_000);
    expect(status).toHaveTextContent("1 minute or less remaining");
    advance(1_000);
    expect(status).toHaveTextContent("30 seconds or less remaining");
    advance(19_000);
    expect(status).toHaveTextContent("30 seconds or less remaining");
    advance(1_000);
    expect(status).toHaveTextContent("10 seconds or less remaining");
    advance(9_000);
    expect(status).toHaveTextContent("10 seconds or less remaining");
    advance(1_000);
    expect(status).toHaveTextContent("timer complete");
    const message = status.textContent;
    advance(5_000);
    expect(status.textContent).toBe(message);
  });

  it("announces only the current milestone after a throttled tab skips several minutes", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    act(() => {
      vi.setSystemTime(Date.now() + 215_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.getByRole("timer")).toHaveTextContent("21:25");
    expect(screen.getByRole("status")).toHaveTextContent("22 minutes or less remaining");
  });

  it("catches up to the deadline after a throttled background tab", () => {
    const { container } = renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const initial = Date.now();
    act(() => {
      vi.setSystemTime(initial + 30_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.getByRole("timer")).toHaveTextContent("24:30");
    expect(Number(container.querySelector(".progress")?.getAttribute("stroke-dashoffset"))).toBeCloseTo(2);
  });

  it("resets when switching modes, including after a pause and when selecting the same mode", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(2_000);
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    fireEvent.click(screen.getByRole("button", { name: "short break" }));
    expect(screen.getByRole("button", { name: "short break" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("timer")).toHaveTextContent("05:00");
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(1_000);
    fireEvent.click(screen.getByRole("button", { name: "short break" }));
    expect(screen.getByRole("timer")).toHaveTextContent("05:00");
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("resets via Escape on the timer control and stops the old interval", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(1_000);
    fireEvent.keyDown(screen.getByRole("button", { name: "Pause" }), { key: "Escape" });
    advance(2_000);
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("25:00");
  });

  it("completes, announces completion and restarts at the configured time", () => {
    renderApp();
    const dialog = openSettings();
    fireEvent.change(within(dialog).getByRole("spinbutton", { name: "pomodoro" }), { target: { value: "1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(60_000);
    expect(screen.getByRole("timer")).toHaveTextContent("00:00");
    expect(screen.getByRole("status")).toHaveTextContent("timer complete");
    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(screen.getByRole("timer")).toHaveTextContent("01:00");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });
});

describe("public asset links", () => {
  it("resolves the favicon and CSS icon masks to public files", () => {
    const html = readFileSync("index.html", "utf8");
    const page = new DOMParser().parseFromString(html, "text/html");
    const favicon = page.querySelector('link[rel="icon"]')?.getAttribute("href");
    const css = readFileSync("src/style.css", "utf8");
    const masks = Array.from(css.matchAll(/url\(["']?(\/assets\/[^"')]+)["']?\)/g), match => match[1]);

    expect(favicon).toBe("/assets/favicon-32x32.png");
    expect(masks).toEqual(expect.arrayContaining([
      "/assets/icon-settings.svg",
      "/assets/icon-close.svg",
      "/assets/icon-arrow-up.svg",
      "/assets/icon-arrow-down.svg",
    ]));
    for (const path of [favicon!, ...masks]) {
      expect(existsSync(resolve("public", path.slice(1)))).toBe(true);
    }
  });

  it("resolves the README preview to a public asset", () => {
    const readme = readFileSync("README.md", "utf8");
    const preview = readme.match(/!\[[^\]]*\]\((\.\/public\/assets\/[^)]+)\)/)?.[1];

    expect(preview).toBeDefined();
    expect(existsSync(resolve(preview!))).toBe(true);
  });

  it("resolves every rendered icon to an existing public file using the deployment base", () => {
    const { container } = renderApp();
    openSettings();
    const expected = new Set([
      "icon-settings.svg",
      "icon-close.svg",
      "icon-arrow-up.svg",
      "icon-arrow-down.svg",
      "check.svg",
    ]);
    const prefix = `${import.meta.env.BASE_URL}assets/`;
    const images = Array.from(container.querySelectorAll("img"));

    expect(images).toHaveLength(11);
    expect(new Set(images.map((img) => img.getAttribute("src")?.slice(prefix.length)))).toEqual(expected);
    for (const image of images) {
      const src = image.getAttribute("src") ?? "";
      expect(src.startsWith(prefix)).toBe(true);
      expect(existsSync(resolve("public/assets", src.slice(prefix.length)))).toBe(true);
      expect(image).toHaveAttribute("alt", "");
    }
  });
});

describe("settings", () => {
  it("has a named dialog and returns focus after closing", () => {
    renderApp();
    const dialog = openSettings();
    const close = within(dialog).getByRole("button", { name: "Close settings" });
    expect(close).toHaveFocus();
    expect(screen.getByRole("button", { name: "Open settings" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(close);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open settings" })).toHaveFocus();
  });

  it("exposes distinct names for steppers and constrains each duration", () => {
    renderApp();
    const dialog = openSettings();
    const input = within(dialog).getByRole("spinbutton", { name: "short break" });
    expect(input).toHaveAttribute("min", "1");
    expect(input).toHaveAttribute("max", "60");
    expect(input).toHaveAttribute("step", "1");
    fireEvent.click(within(dialog).getByRole("button", { name: "Increase short break minutes" }));
    expect(input).toHaveValue(6);
    fireEvent.change(input, { target: { value: "1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Decrease short break minutes" }));
    expect(input).toHaveValue(1);
    fireEvent.change(input, { target: { value: "60" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Increase short break minutes" }));
    expect(input).toHaveValue(60);
  });

  it("discards unapplied changes when canceled and keeps a running timer intact", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const dialog = openSettings();
    fireEvent.change(within(dialog).getByRole("spinbutton", { name: "pomodoro" }), { target: { value: "10" } });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Cyan" }));
    advance(1_000);
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open settings" })).toHaveFocus();
    expect(screen.getByRole("timer")).toHaveTextContent("24:59");
    const reopened = openSettings();
    expect(within(reopened).getByRole("spinbutton", { name: "pomodoro" })).toHaveValue(25);
    expect(within(reopened).getByRole("radio", { name: "Red" })).toBeChecked();
  });

  it("applies duration, font, and color together and resets to pomodoro", () => {
    const { container } = renderApp();
    fireEvent.click(screen.getByRole("button", { name: "long break" }));
    const dialog = openSettings();
    expect(within(dialog).getByRole("radiogroup", { name: "Font" })).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole("spinbutton", { name: "pomodoro" }), { target: { value: "30" } });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Roboto Slab" }));
    fireEvent.click(within(dialog).getByRole("radio", { name: "Purple" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("30:00");
    expect(screen.getByRole("button", { name: "pomodoro" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".app-wrapper")).toHaveClass("theme-purple", "font-s");
    expect(screen.getByRole("button", { name: "Open settings" })).toHaveFocus();
  });

  it("applies all three custom durations and uses them when switching modes", () => {
    renderApp();
    const dialog = openSettings();
    const choices = within(dialog);
    fireEvent.change(choices.getByRole("spinbutton", { name: "pomodoro" }), { target: { value: "1" } });
    fireEvent.change(choices.getByRole("spinbutton", { name: "short break" }), { target: { value: "7" } });
    fireEvent.change(choices.getByRole("spinbutton", { name: "long break" }), { target: { value: "60" } });
    fireEvent.click(choices.getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("timer")).toHaveTextContent("01:00");

    const modeGroup = within(screen.getByRole("group", { name: "Timer mode" }));
    for (const [mode, time] of [["short break", "07:00"], ["long break", "60:00"], ["pomodoro", "01:00"]]) {
      fireEvent.click(modeGroup.getByRole("button", { name: mode }));
      expect(modeGroup.getAllByRole("button", { pressed: true })).toHaveLength(1);
      expect(modeGroup.getByRole("button", { name: mode })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("timer")).toHaveTextContent(time);
    }
    const reopened = within(openSettings());
    expect(reopened.getByRole("spinbutton", { name: "pomodoro" })).toHaveValue(1);
    expect(reopened.getByRole("spinbutton", { name: "short break" })).toHaveValue(7);
    expect(reopened.getByRole("spinbutton", { name: "long break" })).toHaveValue(60);
  });

  it("keeps font and color choices independent and reloads the applied settings", () => {
    const { container } = renderApp();
    const dialog = within(openSettings());
    const fontGroup = within(dialog.getByRole("radiogroup", { name: "Font" }));
    const colorGroup = within(dialog.getByRole("radiogroup", { name: "Color" }));
    expect(fontGroup.getByRole("radio", { name: "Kumbh Sans" })).toBeChecked();
    expect(colorGroup.getByRole("radio", { name: "Red" })).toBeChecked();
    fireEvent.click(fontGroup.getByRole("radio", { name: "Space Mono" }));
    fireEvent.click(colorGroup.getByRole("radio", { name: "Cyan" }));
    expect(fontGroup.getAllByRole("radio", { checked: true })).toHaveLength(1);
    expect(colorGroup.getAllByRole("radio", { checked: true })).toHaveLength(1);
    expect(fontGroup.getByRole("radio", { name: "Space Mono" })).toBeChecked();
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));
    expect(container.querySelector(".app-wrapper")).toHaveClass("theme-cyan", "font-m");
    const reopened = within(openSettings());
    expect(reopened.getByRole("radio", { name: "Cyan" })).toBeChecked();
    expect(reopened.getByRole("radio", { name: "Space Mono" })).toBeChecked();
    fireEvent.click(reopened.getByRole("radio", { name: "Purple" }));
    fireEvent.click(reopened.getByRole("radio", { name: "Roboto Slab" }));
    fireEvent.click(reopened.getByRole("button", { name: "Close settings" }));
    expect(container.querySelector(".app-wrapper")).toHaveClass("theme-cyan", "font-m");
    const again = within(openSettings());
    expect(again.getByRole("radio", { name: "Cyan" })).toBeChecked();
    expect(again.getByRole("radio", { name: "Space Mono" })).toBeChecked();
  });

  it("clears an associated validation error when a duration is corrected and permits applying", () => {
    renderApp();
    const dialog = within(openSettings());
    const input = dialog.getByRole("spinbutton", { name: "long break" });
    fireEvent.change(input, { target: { value: "61" } });
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a whole number from 1 to 60.");
    expect(dialog.getByText("Enter a whole number from 1 to 60.")).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "60" } });
    expect(input).toBeValid();
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(dialog.queryByText("Enter a whole number from 1 to 60.")).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "long break" }));
    expect(screen.getByRole("timer")).toHaveTextContent("60:00");
  });

  it("applying new settings cancels the running timer rather than leaving a stale completion", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "short break" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(30_000);
    const dialog = within(openSettings());
    fireEvent.change(dialog.getByRole("spinbutton", { name: "pomodoro" }), { target: { value: "40" } });
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));
    advance(5 * 60_000);
    expect(screen.getByRole("timer")).toHaveTextContent("40:00");
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("pomodoro ready");
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["", "0", "61", "1.5"])("rejects an invalid duration (%s)", (value) => {
    renderApp();
    const dialog = openSettings();
    const input = within(dialog).getByRole("spinbutton", { name: "pomodoro" });
    fireEvent.change(input, { target: { value } });
    expect(input).toBeInvalid();
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByText("Enter a whole number from 1 to 60.")).toBeInTheDocument();
  });
});
