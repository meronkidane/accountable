import { act } from "@testing-library/react";
import { vi } from "vitest";

import { TOUCH_QUERY, type Layout } from "./lib/layout";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** A window width in each layout, for answering the layout's media queries. */
const WIDTHS: Record<Layout, number> = { compact: 390, medium: 800, wide: 1440 };

export type Screen = { layout: Layout; touch: boolean; dark: boolean };

export const screen: Screen = { layout: "wide", touch: false, dark: false };
const screenListeners = new Map<string, Set<(event: MediaQueryListEvent) => void>>();

function answers(media: string): boolean {
  if (media === DARK_QUERY) return screen.dark;
  if (media === TOUCH_QUERY) return screen.touch;
  // The charts ask, to skip their entry animation. Tests run with motion, as most people have it.
  if (media === REDUCED_MOTION_QUERY) return false;
  const width = /^\(min-width: ([\d.]+)rem\)$/.exec(media);
  if (width) return WIDTHS[screen.layout] >= Number(width[1]) * 16;
  throw new Error(`The test's matchMedia doesn't know ${media}`);
}

/**
 * Stands in for matchMedia, which jsdom leaves out, answering the layout, touch and the
 * device's light or dark setting. test-setup.ts installs it before every test, wide with a
 * mouse in light mode, so every test that doesn't ask for a size gets today's layout.
 */
export function installScreen() {
  Object.assign(screen, { layout: "wide", touch: false, dark: false });
  screenListeners.clear();
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    get matches() {
      return answers(media);
    },
    addEventListener: (_type: "change", listener: (event: MediaQueryListEvent) => void) => {
      if (!screenListeners.has(media)) screenListeners.set(media, new Set());
      screenListeners.get(media)!.add(listener);
    },
    removeEventListener: (_type: "change", listener: (event: MediaQueryListEvent) => void) => {
      screenListeners.get(media)?.delete(listener);
    },
  }));
}

/** Changes the screen as turning the device, resizing the window or the device's dark setting would. */
export function setScreen(change: Partial<Screen>) {
  const before = new Map([...screenListeners.keys()].map((media) => [media, answers(media)]));
  Object.assign(screen, change);
  act(() => {
    for (const [media, listeners] of screenListeners) {
      const matches = answers(media);
      if (matches === before.get(media)) continue;
      for (const listener of listeners) listener({ matches, media } as MediaQueryListEvent);
    }
  });
}

/** Stands in for the device's light or dark setting. set() changes it, as the device would. */
export function fakeDevice(initial: "light" | "dark") {
  installScreen();
  screen.dark = initial === "dark";
  return {
    set(next: "light" | "dark") {
      setScreen({ dark: next === "dark" });
    },
  };
}
