import { describe, expect, it } from "vitest";

import { REVENUE_MARGIN, funnelWidths, labelledMonths, nameFits, revenueEdges, tooltipTrigger } from "./geometry";

// The mockup's funnel figures, and the funnel's width at each window size.
const VALUES = [1920500, 1573500, 1100500, 754500, 494500];
const AT_1440 = 572;
const AT_1280 = 472;

describe("funnelWidths", () => {
  it.each([AT_1440, AT_1280])("keeps every stage in proportion to its value at a width of %i", (width) => {
    const widths = funnelWidths(VALUES, width);
    const room = width - 196 - 6;
    VALUES.forEach((value, index) => {
      expect(widths[index]).toBeCloseTo((value / VALUES[0]) * room, 5);
    });
  });

  it("gives the funnel a spout narrower than its last stage", () => {
    const widths = funnelWidths(VALUES, AT_1280);
    expect(widths).toHaveLength(VALUES.length + 1);
    expect(widths[5]).toBeCloseTo(widths[4] * 0.68, 5);
  });

  it("keeps a small stage wide enough for its name", () => {
    const widths = funnelWidths([1000000, 1000, 1000, 1000, 0], AT_1280);
    expect(widths.slice(1, 4)).toEqual([100, 100, 100]);
    expect(widths[4]).toBe(60);
  });

  it("never gets wider on the way down", () => {
    for (const values of [VALUES, [5000, 5000, 5000, 5000, 5000], [1000000, 900, 800, 700, 0], [0, 0, 0, 0, 0]]) {
      const widths = funnelWidths(values, AT_1280);
      widths.slice(1).forEach((width, index) => {
        expect(width).toBeLessThanOrEqual(widths[index]);
      });
    }
  });
});

describe("revenueEdges", () => {
  const { top, right, bottom, left } = REVENUE_MARGIN;

  it.each([
    [992, 335],
    [832, 261],
  ])("puts the months and the zero line at the same margins at %i by %i", (width, height) => {
    const edges = revenueEdges(width, height, 12, 100000);
    const xAt = (month: number) => ((month - edges.left) / (edges.right - edges.left)) * width;
    const yAt = (value: number) => top + ((100000 - value) / (100000 - edges.bottom)) * (height - top);

    expect(xAt(0)).toBeCloseTo(left, 5);
    expect(xAt(11)).toBeCloseTo(width - right, 5);
    expect(yAt(0)).toBeCloseTo(height - bottom, 5);
  });
});

describe("funnelWidths on a phone", () => {
  it("never draws a stage wider than the room left of the values, however narrow the panel", () => {
    const widths = funnelWidths([100, 80, 50, 20, 10], 256, 152);
    for (const width of widths) expect(width).toBeLessThanOrEqual(256 - 152 - 6);
  });
});

describe("nameFits", () => {
  it("keeps a short name inside a wide segment, and moves a long one out of a narrow one", () => {
    expect(nameFits("Won", 60)).toBe(true);
    expect(nameFits("Negotiation", 92)).toBe(true);
    expect(nameFits("Negotiation", 80)).toBe(false);
  });
});

describe("labelledMonths", () => {
  it("labels every month, or every other, in the wide layout, always ending at the current one", () => {
    expect(labelledMonths(12, "wide", 1)).toHaveLength(12);
    expect(labelledMonths(12, "wide", 2)).toEqual([1, 3, 5, 7, 9, 11]);
  });

  it.each(["compact", "medium"] as const)("labels every third month in the %s layout", (layout) => {
    expect(labelledMonths(12, layout, 1)).toEqual([2, 5, 8, 11]);
    expect(labelledMonths(12, layout, 2)).toEqual([2, 5, 8, 11]);
  });
});

describe("tooltipTrigger", () => {
  it("shows tooltips on a tap with touch, and on hover with a mouse", () => {
    expect(tooltipTrigger(true)).toBe("click");
    expect(tooltipTrigger(false)).toBe("hover");
  });
});
