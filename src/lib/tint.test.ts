import { describe, expect, test } from "bun:test";
import { TINT_VARIABLE_NAMES, tintVariables } from "./tint";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const PICKS = ["#7c6cff", "#4c8dff", "#3dd6c4", "#6fcf5a", "#f5b83d", "#ff5a36", "#ff6fa8"];

describe("tintVariables", () => {
  // The extremes of the free picker too: whatever is chosen, the text stays readable.
  test.each([...PICKS, "#ffffff", "#000000", "#ffff00", "#0000ff"])(
    "keeps the tertiary text over 4.5:1 with %s",
    (pick) => {
      const v = tintVariables(pick);
      expect(contrast("#8c8992", v["--tint-d-ground"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast("#8c8992", v["--tint-d-night"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast("#55525c", v["--tint-l-ground"])).toBeGreaterThanOrEqual(4.5);
    },
  );

  test("a grey pick adds no hue", () => {
    const [r, g, b] = tintVariables("#808080")["--tint-d-glass"].split(" ").map(Number);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(1);
  });

  test("a colour pick leans the ground toward it", () => {
    const ground = tintVariables("#4c8dff")["--tint-d-ground"];
    expect(Number.parseInt(ground.slice(5, 7), 16)).toBeGreaterThan(
      Number.parseInt(ground.slice(1, 3), 16),
    );
  });

  test("writes the same names for every pick", () => {
    expect(Object.keys(tintVariables("#ff5a36"))).toEqual(TINT_VARIABLE_NAMES);
  });
});
