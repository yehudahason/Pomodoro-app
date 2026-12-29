import { describe, expect, it } from "vitest";
import stylesheet from "../style.css?raw";

// Parse the real stylesheet, including pseudo-classes and pseudo-elements.
// Forced-colors uses the user's system palette instead of our design tokens.
const sheet = new CSSStyleSheet();
sheet.replaceSync(stylesheet);

function normalRules(rules: CSSRuleList): CSSStyleRule[] {
  return Array.from(rules).flatMap((rule) => {
    if (rule instanceof CSSStyleRule) return [rule];
    if (rule instanceof CSSMediaRule && !rule.conditionText.includes("forced-colors")) {
      return normalRules(rule.cssRules);
    }
    return [];
  });
}

const rules = normalRules(sheet.cssRules);

function declarations(selector: string, property: string): string[] {
  return rules
    .filter((rule) => rule.selectorText.split(",").some((part) => part.trim() === selector))
    .flatMap((rule) => {
      // A background-color declaration can override the background shorthand.
      const properties = property === "background" ? ["background", "background-color"] : [property];
      return properties.map((name) => rule.style.getPropertyValue(name).trim()).filter(Boolean);
    });
}

function declaration(selector: string, property: string, expected?: string): string {
  const values = [...new Set(declarations(selector, property))];
  expect(values, `${selector} ${property}`).toHaveLength(1);
  if (expected !== undefined) expect(values[0], `${selector} ${property}`).toBe(expected);
  return values[0];
}

function usesToken(selector: string, property: string, token: string): string {
  return declaration(selector, property, `var(--${token})`);
}

function preservesColor(selectors: string[], property: string, expected: string) {
  for (const selector of selectors) {
    for (const value of declarations(selector, property)) {
      expect(value, `${selector} must not override ${property}`).toBe(expected);
    }
  }
}

function resolveColor(value: string, accent?: string): string {
  const variable = value.match(/^var\(--([\w-]+)\)$/)?.[1];
  if (variable === "accent" && accent) return resolveColor(accent);
  if (variable) return resolveColor(declaration(":root", `--${variable}`));
  // CSSOM normalizes literal colors such as the Apply hover color to rgb().
  const rgb = value.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/);
  if (rgb) return `#${rgb.slice(1).map((channel) => Number(channel).toString(16).padStart(2, "0")).join("")}`;
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) return value;
  throw new Error(`Unsupported contrast color: ${value}`);
}

function luminance(hex: string): number {
  let color = hex.slice(1);
  if (color.length === 3) color = [...color].map((digit) => digit + digit).join("");
  const channels = [0, 2, 4].map((offset) => {
    const channel = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first: string, second: string, accent?: string): number {
  const a = luminance(resolveColor(first, accent));
  const b = luminance(resolveColor(second, accent));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("component contrast declarations", () => {
  it.each([
    [".app-wrapper", "color-red-400"],
    [".theme-cyan", "color-cyan-300"],
    [".theme-purple", "color-purple-400"],
  ])("keeps selected mode, timer hover, and progress visible with %s", (theme, token) => {
    const accent = usesToken(theme, "--accent", token);
    const selected = '.btn[aria-pressed="true"]';
    const background = usesToken(selected, "background", "accent");
    const label = usesToken(selected, "color", "color-blue-850");
    const hoverLabel = usesToken(`${selected}:hover`, "color", "color-blue-950");
    preservesColor([`${selected}:hover`], "background", background);
    const timerBackground = usesToken(".timer-container::before", "background", "color-blue-900");
    const hover = usesToken(".timer-action:hover", "color", "accent");
    const ring = usesToken(".progress", "stroke", "accent");
    expect(contrast(label, background, accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hoverLabel, background, accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hover, timerBackground, accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ring, timerBackground, accent)).toBeGreaterThanOrEqual(3);
  });

  it("keeps inactive mode labels and their hover state readable", () => {
    const surface = usesToken(".mode-group", "background", "color-blue-900");
    declaration(".btn", "background", "transparent");
    preservesColor([".btn:hover", ".app-wrapper.font-m .btn"], "background", "transparent");
    const label = usesToken(".btn", "color", "color-muted");
    preservesColor([".app-wrapper.font-m .btn"], "color", label);
    const hover = usesToken(".btn:hover", "color", "color-blue-100");
    expect(contrast(label, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hover, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the timer digits and action text readable against the actual timer surface", () => {
    const inherited = usesToken("body", "color", "color-blue-100");
    // Timer digits inherit body text color through these ancestors and font variants.
    preservesColor([
      ".app-wrapper", ".app-wrapper.font-s", ".app-wrapper.font-m", ".theme-cyan", ".theme-purple",
      ".app-wrapper main", ".timer-container", ".time-display", ".time-value", ".font-m .time-value",
    ], "color", inherited);
    preservesColor([".time-display", ".time-value", ".font-m .time-value"], "background", "transparent");
    const surface = usesToken(".timer-container::before", "background", "color-blue-900");
    const action = usesToken(".timer-action", "color", "color-blue-100");
    declaration(".timer-action", "background", "transparent");
    preservesColor([".timer-action:hover"], "background", "transparent");
    expect(contrast(inherited, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(action, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps settings duration labels readable", () => {
    const label = usesToken(".input-group label", "color", "color-label");
    const surface = usesToken(".settings-content", "background", "color-white");
    preservesColor([".settings-body", ".section1", ".time-inputs", ".input-group", ".input-group label"], "background", "transparent");
    expect(contrast(label, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps duration input values readable", () => {
    const input = 'input[type="number"]';
    const color = usesToken(input, "color", "color-blue-850");
    const surface = usesToken(input, "background", "color-blue-50");
    expect(contrast(color, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the Apply button readable, including hover", () => {
    const color = usesToken(".btn-apply", "color", "color-blue-900");
    const surface = usesToken(".btn-apply", "background", "color-red-400");
    const hoverSurface = declaration(".btn-apply:hover", "background");
    preservesColor([".btn-apply:hover"], "color", color);
    expect(contrast(color, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color, hoverSurface)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps unselected and selected font labels readable", () => {
    const ordinary = ".font-option span";
    const checked = ".font-option input:checked + span";
    const foreground = usesToken(ordinary, "color", "color-blue-850");
    const background = usesToken(ordinary, "background", "color-blue-50");
    const selectedForeground = usesToken(checked, "color", "color-white");
    const selectedBackground = usesToken(checked, "background", "color-blue-900");
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(selectedForeground, selectedBackground)).toBeGreaterThanOrEqual(4.5);
  });
});
