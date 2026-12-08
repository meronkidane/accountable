import { type RefObject, useEffect, useRef, useState } from "react";

import type { Layout } from "../../lib/layout";

/**
 * Which months a chart labels, counting back from the current one so it's always labelled.
 * The wide layout labels every `wideStep`th month. The compact and medium layouts have less
 * room, so they label every third.
 */
export function labelledMonths(count: number, layout: Layout, wideStep: number): number[] {
  const step = layout === "wide" ? wideStep : 3;
  const last = count - 1;
  return Array.from({ length: count }, (_, index) => index).filter((index) => (last - index) % step === 0);
}

/** A tap shows a chart's tooltip and keeps it until a tap elsewhere. With a mouse, hovering does. */
export function tooltipTrigger(touch: boolean): "click" | "hover" {
  return touch ? "click" : "hover";
}

/**
 * The Tooltip's trigger and its active setting (H11). Recharts keeps a tapped tooltip open
 * until another tap on the chart, so a tap anywhere outside the chart hides it here, and the
 * next tap inside hands it back to Recharts.
 */
export function useTapTooltip(touch: boolean, chart: RefObject<HTMLElement | null>) {
  const [tapped, setTapped] = useState(false);

  useEffect(() => {
    if (!touch) return;
    function pressed(event: PointerEvent) {
      setTapped(chart.current?.contains(event.target as Node) ?? false);
    }
    document.addEventListener("pointerdown", pressed, true);
    return () => document.removeEventListener("pointerdown", pressed, true);
  }, [touch, chart]);

  return { trigger: tooltipTrigger(touch), active: touch && !tapped ? false : undefined };
}

export function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return { ref, size };
}

export const FUNNEL_SIDE = 196; // Room to the right for the values and percentages.
/** In the compact and medium layouts: a 96px column for the values, then the percentages. */
export const FUNNEL_SIDE_NARROW = 152;

/** A stage name's width per letter in the funnel's 14px semibold type, measured from "Negotiation". */
const NAME_LETTER_PX = 7.4;

/** Whether a stage name fits inside a funnel segment this wide, with 4px either side. */
export function nameFits(name: string, segmentWidth: number) {
  return name.length * NAME_LETTER_PX + 8 <= segmentWidth;
}
export const FUNNEL_ROUND = 6; // Rounded corners come from a stroke this wide with rounded joins.
const NARROWEST = 100; // Keeps a small stage wide enough for its name.
const NARROWEST_LAST = 60; // The last stage's name is short, so it can keep narrowing.
const SPOUT = 0.68; // The last stage tapers this much further, to end neatly.

/** Each stage's top edge is as wide as the value that reached it, then one more for the spout. */
export function funnelWidths(values: number[], width: number, side = FUNNEL_SIDE) {
  const room = width - side - FUNNEL_ROUND;
  const widest = Math.max(values[0], 1);
  const last = values.length - 1;
  // Never wider than the room, however narrow the panel.
  const widths = values.map((value, index) =>
    Math.min(Math.max((value / widest) * room, index === last ? NARROWEST_LAST : NARROWEST), room),
  );
  widths.push(widths[last] * SPOUT);
  return widths;
}

export const REVENUE_MARGIN = { top: 30, right: 64, bottom: 28, left: 36 };

/**
 * The margins are in pixels, but the axes work in months and dollars. The fill runs
 * past the months on both sides and below zero, to the panel's edges, so this says how
 * far that is at this size. Fixed shares would only line up at one window size.
 */
export function revenueEdges(width: number, height: number, months: number, top: number) {
  const { top: above, right, bottom, left } = REVENUE_MARGIN;
  const last = months - 1;
  const perMonth = (width - left - right) / last;
  return {
    left: -left / perMonth,
    right: last + right / perMonth,
    bottom: (-top * bottom) / (height - above - bottom),
  };
}

/** How far down the revenue chart a dollar value sits, in pixels, at this height. */
export function revenueY(value: number, height: number, top: number, bottom: number) {
  return REVENUE_MARGIN.top + ((top - value) / (top - bottom)) * (height - REVENUE_MARGIN.top);
}
