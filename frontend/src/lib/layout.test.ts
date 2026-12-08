import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { setScreen } from "../test-screen";
import { useLayout, useTouch } from "./layout";

/** A window of this many pixels across, answering min-width queries as a browser would. */
function windowOf(initialWidth: number) {
  let width = initialWidth;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    get matches() {
      const rem = /min-width: ([\d.]+)rem/.exec(media);
      return rem ? width >= Number(rem[1]) * 16 : false;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  return {
    resize(next: number) {
      width = next;
      act(() => listeners.forEach((listener) => listener()));
    },
  };
}

describe("useLayout", () => {
  it.each([
    [320, "compact"],
    [767, "compact"],
    [768, "medium"],
    [1023, "medium"],
    [1024, "wide"],
    [2560, "wide"],
  ])("at %ipx is %s", (width, layout) => {
    windowOf(width);
    expect(renderHook(() => useLayout()).result.current).toBe(layout);
  });

  it("follows the window as it's resized", () => {
    const screen = windowOf(1440);
    const { result } = renderHook(() => useLayout());
    screen.resize(800);
    expect(result.current).toBe("medium");
    screen.resize(390);
    expect(result.current).toBe("compact");
    screen.resize(1366);
    expect(result.current).toBe("wide");
  });
});

describe("useTouch", () => {
  it("follows (any-pointer: coarse)", () => {
    const { result } = renderHook(() => useTouch());
    expect(result.current).toBe(false);
    setScreen({ touch: true });
    expect(result.current).toBe(true);
    setScreen({ touch: false });
    expect(result.current).toBe(false);
  });
});
