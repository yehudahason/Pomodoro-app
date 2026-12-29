import { useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { useTheme } from "../ThemeProvider";
import type { Color, Font, BreakTimes, Mode } from "../types/types";
import { modeLabels } from "../types/types";
import ArrowUp from "../assets/icon-arrow-up.svg";
import ArrowDown from "../assets/icon-arrow-down.svg";
import Close from "../assets/icon-close.svg";
import Check from "../assets/check.svg";

const modes: Mode[] = ["pomodoro", "short", "long"];
const fonts: { value: Font; label: string }[] = [
  { value: "font-p", label: "Kumbh Sans" },
  { value: "font-s", label: "Roboto Slab" },
  { value: "font-m", label: "Space Mono" },
];
const colors: Color[] = ["Red", "Cyan", "Purple"];

const SettingsModal = ({ openerRef }: { openerRef: RefObject<HTMLButtonElement | null> }) => {
  const { breakTimes, color, font, setShowSetting, applySettings } = useTheme();
  // Drafts are initialized every time the dialog opens, so Close and Escape
  // discard unapplied edits without changing the active timer or theme.
  const [times, setTimes] = useState<Record<Mode, string>>({
    pomodoro: String(breakTimes.pomodoro),
    short: String(breakTimes.short),
    long: String(breakTimes.long),
  });
  const [invalidTimes, setInvalidTimes] = useState<Partial<Record<Mode, boolean>>>({});
  const [draftFont, setDraftFont] = useState(font);
  const [draftColor, setDraftColor] = useState(color);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const opener = openerRef.current;
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, [openerRef]);

  function step(mode: Mode, change: number) {
    setInvalidTimes((previous) => ({ ...previous, [mode]: false }));
    setTimes((previous) => {
      const parsed = Number(previous[mode]);
      const current = previous[mode] !== "" && Number.isFinite(parsed)
        ? Math.round(parsed)
        : breakTimes[mode];
      return { ...previous, [mode]: String(Math.min(60, Math.max(1, current + change))) };
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values: BreakTimes = {
      pomodoro: Number(times.pomodoro),
      short: Number(times.short),
      long: Number(times.long),
    };
    if (!modes.every((mode) => Number.isInteger(values[mode]) && values[mode] >= 1 && values[mode] <= 60)) return;
    applySettings(draftColor, draftFont, values);
  }

  return (
    <dialog
      ref={dialogRef}
      className="settings-modal"
      aria-labelledby="settings-title"
      onCancel={(event) => {
        event.preventDefault();
        setShowSetting(false);
      }}
    >
      <form className="settings-content" onSubmit={submit}>
        <header className="settings-header">
          <h2 id="settings-title">Settings</h2>
          <button ref={closeRef} type="button" className="close"
            aria-label="Close settings" onClick={() => setShowSetting(false)}>
            <img src={Close} alt="" />
          </button>
        </header>
        <div className="settings-body">
          <section className="section1" aria-labelledby="time-settings-title">
            <h3 id="time-settings-title">Time (Minutes)</h3>
            <p id="time-range" className="sr-only">Enter a whole number from 1 to 60 minutes.</p>
            <div className="time-inputs">
              {modes.map((mode) => (
                <div className="input-group" key={mode}>
                  <label htmlFor={`minutes-${mode}`}>{modeLabels[mode]}</label>
                  <div className="number-field">
                    <input id={`minutes-${mode}`} type="number"
                      min={1} max={60} step={1} required
                      aria-invalid={invalidTimes[mode] || undefined}
                      aria-describedby={invalidTimes[mode] ? `minutes-error-${mode}` : "time-range"}
                      value={times[mode]}
                      onInvalid={() => setInvalidTimes((previous) => ({ ...previous, [mode]: true }))}
                      onChange={(event) => {
                        const { value, validity } = event.currentTarget;
                        setTimes((previous) => ({ ...previous, [mode]: value }));
                        if (validity.valid) {
                          setInvalidTimes((previous) => ({ ...previous, [mode]: false }));
                        }
                      }} />
                    <div className="arrow-container">
                      <button type="button" aria-label={`Increase ${modeLabels[mode]} minutes`} onClick={() => step(mode, 1)}>
                        <img src={ArrowUp} alt="" />
                      </button>
                      <button type="button" aria-label={`Decrease ${modeLabels[mode]} minutes`} onClick={() => step(mode, -1)}>
                        <img src={ArrowDown} alt="" />
                      </button>
                    </div>
                  </div>
                  {invalidTimes[mode] && (
                    <span className="field-error" id={`minutes-error-${mode}`}>
                      Enter a whole number from 1 to 60.
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
          <section className="selection-row" aria-labelledby="font-title">
            <h3 id="font-title">Font</h3>
            <div className="font-group" role="radiogroup" aria-labelledby="font-title">
              {fonts.map(({ value, label }) => (
                <label key={value} className={`font-option ${value}`}>
                  <input type="radio" name="font" value={value} className="sr-only-choice"
                    aria-label={label} checked={draftFont === value}
                    onChange={() => setDraftFont(value)} />
                  <span aria-hidden="true">Aa</span>
                </label>
              ))}
            </div>
          </section>
          <section className="selection-row" aria-labelledby="color-title">
            <h3 id="color-title">Color</h3>
            <div className="color-group" role="radiogroup" aria-labelledby="color-title">
              {colors.map((value) => (
                <label key={value} className={`color-option ${value.toLowerCase()}`}>
                  <input type="radio" name="color" value={value} className="sr-only-choice"
                    aria-label={value} checked={draftColor === value} onChange={() => setDraftColor(value)} />
                  <span aria-hidden="true"><img src={Check} alt="" /></span>
                </label>
              ))}
            </div>
          </section>
        </div>
        <button type="submit" className="btn-apply">Apply</button>
      </form>
    </dialog>
  );
};

export default SettingsModal;
