import { describe, expect, it } from "vitest";
import stylesheet from "../style.css?raw";

// Protect the design tokens used by the main controls from contrast
// regressions. This is not a substitute for a rendered accessibility audit.
function token(name: string): string {
  const match = stylesheet.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\\s*;`, "i"));
  if (!match) throw new Error(`Missing hexadecimal color token: ${name}`);
  return match[1];
}

function luminance(hex: string): number {
  let color = hex.slice(1);
  if (color.length === 3) color = [...color].map((digit) => digit + digit).join("");
  const channels = [0, 2, 4].map((offset) => {
    const channel = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first: string, second: string): number {
  const a = luminance(token(first));
  const b = luminance(token(second));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("design token contrast", () => {
  it.each(["color-red-400", "color-cyan-300", "color-purple-400"])(
    "keeps selected mode text, timer action hover text, and progress visible with %s",
    (accent) => {
      // Selected mode label against the accent, and hovered label against
      // the dark timer surface. The latter also exceeds the ring's 3:1 target.
      expect(contrast("color-blue-850", accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent, "color-blue-900")).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([
    ["inactive mode labels", "color-muted", "color-blue-900"],
    ["timer text", "color-blue-100", "color-blue-900"],
    ["settings labels", "color-label", "color-white"],
    ["duration inputs", "color-blue-850", "color-blue-50"],
    ["apply button", "color-blue-900", "color-red-400"],
    ["selected font label", "color-white", "color-blue-900"],
  ])("keeps %s readable at a minimum 4.5:1", (_label, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });
});
