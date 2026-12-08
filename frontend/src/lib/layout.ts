import { useSyncExternalStore } from "react";

export type Layout = "compact" | "medium" | "wide";

// styles.css names the widths, and these are its fallbacks for a page without the stylesheet.
const FALLBACK = { md: "48rem", lg: "64rem" };

export const TOUCH_QUERY = "(any-pointer: coarse)";

function breakpoint(name: keyof typeof FALLBACK) {
  const fromCss = getComputedStyle(document.documentElement).getPropertyValue(`--breakpoint-${name}`).trim();
  return fromCss || FALLBACK[name];
}

/** The media queries for the medium and wide layouts, from the widths in styles.css. */
export function layoutQueries() {
  return { medium: `(min-width: ${breakpoint("md")})`, wide: `(min-width: ${breakpoint("lg")})` };
}

type Store<T> = { subscribe: (onChange: () => void) => () => void; read: () => T };

function mediaStore<T>(queries: () => string[], read: (matches: boolean[]) => T): Store<T> {
  return {
    subscribe(onChange) {
      const lists = queries().map((query) => matchMedia(query));
      for (const list of lists) list.addEventListener("change", onChange);
      return () => {
        for (const list of lists) list.removeEventListener("change", onChange);
      };
    },
    read: () => read(queries().map((query) => matchMedia(query).matches)),
  };
}

const layoutStore = mediaStore<Layout>(
  () => {
    const { medium, wide } = layoutQueries();
    return [medium, wide];
  },
  ([medium, wide]) => (wide ? "wide" : medium ? "medium" : "compact"),
);

const touchStore = mediaStore(
  () => [TOUCH_QUERY],
  ([touch]) => touch,
);

/**
 * The layout the window's width picks, following the window as it changes. Only for what
 * CSS can't do alone, because a component swapped on a layout change loses its state.
 */
export function useLayout(): Layout {
  return useSyncExternalStore(layoutStore.subscribe, layoutStore.read, () => "wide");
}

/** Whether any pointer is a finger: a phone, a tablet or a touch-screen laptop. */
export function useTouch(): boolean {
  return useSyncExternalStore(touchStore.subscribe, touchStore.read, () => false);
}
