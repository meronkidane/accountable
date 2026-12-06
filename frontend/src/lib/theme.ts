// The inline script in index.html applies the remembered theme before the first paint,
// with the same key, class and media query. It can't import these, because it runs before
// any module, so src/theme-script.test.ts checks they agree.
export const MODE_KEY = "accountable-mode";
export const DARK_CLASS = "dark";
export const DEVICE_DARK = "(prefers-color-scheme: dark)";

export type Theme = "light" | "dark" | "system";

export const THEMES: readonly Theme[] = ["light", "dark", "system"];

/** The remembered theme. System unless this browser stored light or dark, and never throws. */
export function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(MODE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function deviceQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(DEVICE_DARK) : null;
}

/** Whether the device asks for dark. Light when the browser can't say. */
export function deviceIsDark(): boolean {
  return deviceQuery()?.matches ?? false;
}

// The choice in force on this page. It outlives refused storage until the page reloads.
let chosen: Theme | null = null;
let watched: MediaQueryList | null = null;

function paint(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && deviceIsDark());
  document.documentElement.classList.toggle(DARK_CLASS, dark);
}

function onDeviceChange() {
  if (chosen === "system") paint("system");
}

/** Shows the theme at once and, while it's System, keeps following the device. Remembers nothing. */
export function showTheme(theme: Theme) {
  chosen = theme;
  paint(theme);
  if (theme === "system" && !watched) {
    watched = deviceQuery();
    watched?.addEventListener("change", onDeviceChange);
  } else if (theme !== "system" && watched) {
    watched.removeEventListener("change", onDeviceChange);
    watched = null;
  }
}

/** The theme in force on this page: the last one chosen, or the remembered one. */
export function currentTheme(): Theme {
  return chosen ?? readTheme();
}

/** Shows the theme and remembers it, if this browser will store it. */
export function applyTheme(theme: Theme) {
  showTheme(theme);
  try {
    localStorage.setItem(MODE_KEY, theme);
  } catch {
    // Some browser settings refuse storage. The theme still holds until the page reloads.
  }
}

/** Takes up the remembered theme when the app starts, so System follows the device from the first paint on. */
export function startTheme() {
  showTheme(readTheme());
}

/** Forgets the choice in force, as a reload does. For tests. */
export function resetTheme() {
  watched?.removeEventListener("change", onDeviceChange);
  watched = null;
  chosen = null;
}
