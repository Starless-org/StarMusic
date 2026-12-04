import { describe, expect, test } from "bun:test";
import { CENTRE, figure, near, scatter } from "./constellation";

describe("scatter", () => {
  test("a new friend moves nobody", () => {
    expect(scatter(50).slice(0, 8)).toEqual(scatter(8));
  });

  test("stays inside the sky and off the centre", () => {
    for (const spot of scatter(50)) {
      expect(spot.x).toBeGreaterThan(0);
      expect(spot.x).toBeLessThan(100);
      expect(spot.y).toBeGreaterThan(0);
      expect(spot.y).toBeLessThan(100);
      expect(Math.hypot(spot.x - CENTRE.x, spot.y - CENTRE.y)).toBeGreaterThan(20);
    }
  });
});

describe("figure", () => {
  test("draws nothing without pins, and closes from two", () => {
    expect(figure([])).toEqual([]);
    expect(figure([near(0, 1)])).toHaveLength(1);
    expect(figure([near(0, 2), near(1, 2)])).toHaveLength(3);
  });
});
