// The inline script in index.html applies the remembered mode before the first paint,
// with the same key and class. It can't import these, because it runs before any module.
export const MODE_KEY = "accountable-mode";
export const DARK_CLASS = "dark";

export type Mode = "light" | "dark";

/** The remembered mode. Light unless this browser stored dark, and never throws. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Shows the mode at once and remembers it, if this browser will store it. */
export function applyMode(mode: Mode) {
  document.documentElement.classList.toggle(DARK_CLASS, mode === "dark");
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Some browser settings refuse storage. The mode still holds until the page reloads.
  }
}
