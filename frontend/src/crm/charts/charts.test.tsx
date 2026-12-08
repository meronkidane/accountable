import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setScreen } from "../../test-utils";
import type { Dashboard } from "../queries";
import { DealsWonChart } from "./DealsWonChart";
import { RevenueChart } from "./RevenueChart";
import { SalesFunnel } from "./SalesFunnel";

const LABELS = ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];

function monthsOf(revenues: number[], deals: number[]): Dashboard["months"] {
  return LABELS.map((label, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}`,
    label,
    revenue: revenues[index],
    deals: deals[index],
  }));
}

const MONTHS = monthsOf(
  [12000, 0, 18500, 22000, 9000, 31000, 27500, 40000, 15000, 36000, 52000, 21000],
  [2, 0, 3, 4, 1, 5, 4, 6, 2, 5, 7, 3],
);

const FUNNEL: Dashboard["funnel"] = [
  { stage: "new", value: 1920500, carried: null },
  { stage: "qualified", value: 1573500, carried: 82 },
  { stage: "proposal", value: 1100500, carried: 70 },
  { stage: "negotiation", value: 754500, carried: 69 },
  { stage: "won", value: 494500, carried: 66 },
];

const SIZE = { width: 800, height: 320 };

/** jsdom has no layout, so every chart is given the same panel size. */
function giveChartsASize(size = SIZE) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly report: ResizeObserverCallback) {}
      observe() {
        const entry = { contentRect: size } as ResizeObserverEntry;
        this.report([entry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    },
  );
}

/** Moves the pointer over the chart, a share of the way across it. */
function hoverAcross(chart: HTMLElement, share: number) {
  const surface = chart.querySelector(".recharts-wrapper") ?? chart;
  fireEvent.mouseMove(surface, { clientX: SIZE.width * share, clientY: SIZE.height / 2 });
}

/** Recharts follows the pointer once per animation frame, so the tooltip catches up a moment later. */
async function expectTooltip(...parts: string[]) {
  await waitFor(() => {
    const text = document.querySelector(".recharts-tooltip-wrapper")?.textContent ?? "";
    for (const part of parts) expect(text).toContain(part);
  });
  return document.querySelector(".recharts-tooltip-wrapper")?.textContent ?? "";
}

beforeEach(() => giveChartsASize());

describe("DealsWonChart", () => {
  it("describes the chart and this month's count for screen readers", () => {
    render(<DealsWonChart months={MONTHS} />);
    expect(
      screen.getByRole("img", { name: "Deals won per month for the last 12 months, with 3 so far this month" }),
    ).toBeTruthy();
  });

  it("labels every other month, ending at the current one", () => {
    render(<DealsWonChart months={MONTHS} />);
    const chart = screen.getByRole("img");
    for (const label of ["Nov", "Sep", "Jul", "May", "Mar", "Jan"]) expect(within(chart).getByText(label)).toBeTruthy();
    expect(within(chart).queryByText("Oct")).toBeNull();
  });

  it("marks the current month as so far", () => {
    render(<DealsWonChart months={MONTHS} />);
    expect(within(screen.getByRole("img")).getAllByText("so far")).toHaveLength(1);
  });

  it("puts whole-number steps on its axis, reaching past the best month", () => {
    render(<DealsWonChart months={MONTHS} />);
    const chart = screen.getByRole("img");
    for (const tick of ["3", "6", "9"]) expect(within(chart).getByText(tick)).toBeTruthy();
  });

  it("still draws the months when nothing was won", () => {
    render(<DealsWonChart months={monthsOf(Array(12).fill(0), Array(12).fill(0))} />);
    const chart = screen.getByRole("img", { name: /with 0 so far this month/ });
    expect(within(chart).getByText("Nov")).toBeTruthy();
  });

  it("shows a month's deals when hovered, and says the current month is so far", async () => {
    render(<DealsWonChart months={MONTHS} />);
    const chart = screen.getByRole("img");

    hoverAcross(chart, 0.97);
    await expectTooltip("3 deals", "Nov so far");

    hoverAcross(chart, 0.07);
    expect(await expectTooltip("2 deals", "Dec")).not.toContain("so far");
  });

  it("draws its bars in the Won colors, with the current month softer", () => {
    render(<DealsWonChart months={MONTHS} />);
    const fills = [...screen.getByRole("img").querySelectorAll(".recharts-bar-rectangle path")].map((bar) =>
      bar.getAttribute("fill"),
    );
    expect(fills.slice(0, -1).every((fill) => fill === "var(--color-won-fill)")).toBe(true);
    expect(fills.at(-1)).toBe("var(--color-won-soft)");
  });

  it("draws nothing until the panel has a size", () => {
    giveChartsASize({ width: 0, height: 0 });
    render(<DealsWonChart months={MONTHS} />);
    expect(screen.getByRole("img").querySelector("svg")).toBeNull();
  });
});

describe("RevenueChart", () => {
  it("describes the chart and this month's revenue for screen readers", () => {
    render(<RevenueChart months={MONTHS} />);
    expect(
      screen.getByRole("img", {
        name: "Revenue won per month for the last 12 months, ending at $21,000 so far this month",
      }),
    ).toBeTruthy();
  });

  it("labels every month", () => {
    render(<RevenueChart months={MONTHS} />);
    const chart = screen.getByRole("img");
    for (const label of LABELS) expect(within(chart).getByText(label)).toBeTruthy();
  });

  it("draws its line in the Won color, with month labels in Midnight on the Sea Green fill", () => {
    render(<RevenueChart months={MONTHS} />);
    const chart = screen.getByRole("img");
    const lines = [...chart.querySelectorAll(".recharts-line path")].map((line) => line.getAttribute("stroke"));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((stroke) => stroke === "var(--color-won-fill)")).toBe(true);
    expect(within(chart).getByText("Nov").closest("text")?.getAttribute("fill")).toBe("var(--color-midnight)");
  });

  it("writes money labels on the Sea Green fill in Midnight, and those above it in ink", () => {
    render(<RevenueChart months={monthsOf([...Array(11).fill(10000), 90000], Array(12).fill(1))} />);
    const ink = (label: string) => within(screen.getByRole("img")).getByText(label).closest("text")?.style.fill;
    expect(["$25k", "$50k", "$75k"].map(ink)).toEqual(Array(3).fill("var(--color-midnight)"));
    expect(ink("$100k")).toBe("var(--color-ink)");
  });

  it("puts short money figures on its axis, up to a round top", () => {
    render(<RevenueChart months={MONTHS} />);
    const chart = screen.getByRole("img");
    for (const tick of ["$25k", "$50k", "$75k", "$100k"]) expect(within(chart).getByText(tick)).toBeTruthy();
  });

  it.each([
    [9000, "$10k"],
    [1500, "$2k"],
    [2400, "$2.5k"],
    [4000, "$5k"],
  ])("rounds a best month of %i up to %s", (best, top) => {
    render(<RevenueChart months={monthsOf([...Array(11).fill(0), best], Array(12).fill(1))} />);
    expect(within(screen.getByRole("img")).getByText(top)).toBeTruthy();
  });

  it("gives the figures in a table for anyone who can't see the chart", () => {
    render(<RevenueChart months={MONTHS} />);
    const table = screen.getByRole("table", { name: "Revenue and deals won per month" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual(["Month", "Revenue won", "Deals won"]);
    const october = within(table).getByRole("rowheader", { name: "Oct" }).closest("tr")!;
    expect(
      within(october)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["$52,000", "7"]);
    expect(within(table).getAllByRole("row")).toHaveLength(13);
  });

  it("shows a month's revenue when hovered, and says the current month is so far", async () => {
    render(<RevenueChart months={MONTHS} />);
    const chart = screen.getByRole("img");

    hoverAcross(chart, 0.9);
    await expectTooltip("$21,000", "Nov so far");

    hoverAcross(chart, 0.05);
    expect(await expectTooltip("$12,000", "Dec")).not.toContain("so far");
  });

  it("draws nothing until the panel is bigger than its margins", () => {
    giveChartsASize({ width: 60, height: 40 });
    render(<RevenueChart months={MONTHS} />);
    expect(screen.getByRole("img").querySelector("svg")).toBeNull();
    expect(screen.getByRole("table")).toBeTruthy();
  });
});

describe("SalesFunnel", () => {
  it("describes the value reaching each stage for screen readers", () => {
    render(<SalesFunnel stages={FUNNEL} />);
    expect(
      screen.getByRole("img", {
        name:
          "Sales funnel, value reaching each stage: New $1,920,500, Qualified $1,573,500, " +
          "Proposal $1,100,500, Negotiation $754,500, Won $494,500",
      }),
    ).toBeTruthy();
  });

  it("names each stage with its value", () => {
    render(<SalesFunnel stages={FUNNEL} />);
    const chart = screen.getByRole("img");
    for (const name of ["New", "Qualified", "Proposal", "Negotiation", "Won"]) {
      expect(within(chart).getByText(name)).toBeTruthy();
    }
    for (const value of ["$1,920,500", "$1,573,500", "$1,100,500", "$754,500", "$494,500"]) {
      expect(within(chart).getByText(value)).toBeTruthy();
    }
  });

  it("labels bright stages in Midnight, white stages in white and Won in Won ink", () => {
    render(<SalesFunnel stages={FUNNEL} />);
    const chart = screen.getByRole("img");
    const ink = (name: string) => within(chart).getByText(name).style.fill;
    expect(["New", "Qualified", "Proposal"].map(ink)).toEqual(Array(3).fill("var(--color-midnight)"));
    expect(ink("Negotiation")).toBe("var(--color-white)");
    expect(ink("Won")).toBe("var(--color-won-ink)");
  });

  it("shows the share carried forward between stages, but none above the first", () => {
    render(<SalesFunnel stages={FUNNEL} />);
    const chart = screen.getByRole("img");
    for (const share of ["82%", "70%", "69%", "66%"]) expect(within(chart).getByText(share)).toBeTruthy();
    expect(chart.textContent?.match(/%/g)).toHaveLength(4);
  });

  it("shows the value that reached a stage when hovered", async () => {
    render(<SalesFunnel stages={FUNNEL} />);
    const chart = screen.getByRole("img");
    const segment = within(chart).getByText("Qualified").closest(".recharts-funnel-trapezoid") ?? chart;
    fireEvent.mouseEnter(segment);
    await expectTooltip("$1,573,500", "reached Qualified");
  });

  it("puts a stage name that doesn't fit its segment above its value, in ink, on a narrow phone", () => {
    setScreen({ layout: "compact", touch: true });
    giveChartsASize({ width: 260, height: 300 });
    render(<SalesFunnel stages={FUNNEL} />);
    const chart = screen.getByRole("img");
    // New is the widest segment and keeps its name inside; Negotiation's is too narrow.
    expect(within(chart).getByText("New").getAttribute("text-anchor")).toBe("middle");
    const negotiation = within(chart).getByText("Negotiation");
    expect(negotiation.getAttribute("text-anchor")).toBeNull();
    expect(negotiation.style.fill).toBe("var(--color-ink)");
    expect(Number(negotiation.getAttribute("x"))).toBe(260 - 152 + 16);
  });

  it("draws nothing until there's room beside it for the figures", () => {
    giveChartsASize({ width: 150, height: 300 });
    render(<SalesFunnel stages={FUNNEL} />);
    expect(screen.getByRole("img").querySelector("svg")).toBeNull();
  });
});

describe("charts on smaller screens and touch", () => {
  it.each(["compact", "medium"] as const)(
    "label every third month in the %s layout, ending at the current one",
    (layout) => {
      setScreen({ layout });
      render(<RevenueChart months={MONTHS} />);
      const chart = screen.getByRole("img");
      for (const label of ["Nov", "Aug", "May", "Feb"]) expect(within(chart).getByText(label)).toBeTruthy();
      for (const label of ["Oct", "Sep", "Dec"]) expect(within(chart).queryByText(label)).toBeNull();
    },
  );

  it("labels the deals-won chart's every third month too", () => {
    setScreen({ layout: "compact" });
    render(<DealsWonChart months={MONTHS} />);
    const chart = screen.getByRole("img");
    for (const label of ["Nov", "Aug", "May", "Feb"]) expect(within(chart).getByText(label)).toBeTruthy();
    expect(within(chart).queryByText("Sep")).toBeNull();
  });

  it("shows a month's figures on a tap, and keeps them until a tap elsewhere (H11)", async () => {
    setScreen({ layout: "compact", touch: true });
    render(
      <>
        <p>Elsewhere</p>
        <DealsWonChart months={MONTHS} />
      </>,
    );
    const surface = screen.getByRole("img").querySelector(".recharts-wrapper")!;
    const at = { clientX: SIZE.width * 0.97, clientY: SIZE.height / 2 };
    // With touch, moving across the chart shows nothing: only a tap does.
    fireEvent.mouseMove(surface, at);
    fireEvent.pointerDown(surface, at);
    fireEvent.click(surface, at);
    await expectTooltip("3 deals", "Nov so far");
    fireEvent.mouseLeave(surface);
    expect(await expectTooltip("3 deals")).toContain("Nov so far");

    fireEvent.pointerDown(screen.getByText("Elsewhere"));
    await waitFor(() => expect(document.querySelector(".recharts-tooltip-wrapper")?.textContent ?? "").toBe(""));

    // The next tap on the chart shows it again.
    fireEvent.pointerDown(surface, at);
    fireEvent.click(surface, at);
    await expectTooltip("3 deals", "Nov so far");
  });
});
