import { Moon, Sun } from "lucide-react";
import { useState } from "react";

import { applyMode, readMode, type Mode } from "../lib/theme";

/**
 * Switches between light and dark mode. The mode lives in a class on <html> and in this
 * button's own state, so a switch recolors the page without re-rendering anything else.
 */
export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>(readMode);
  const next = mode === "dark" ? "light" : "dark";

  function toggle() {
    applyMode(next);
    setMode(next);
  }

  return (
    <button type="button" className="icon-btn" aria-label={`Switch to ${next} mode`} onClick={toggle}>
      {mode === "dark" ? (
        <Sun size={17} aria-hidden="true" data-icon="sun" />
      ) : (
        <Moon size={17} aria-hidden="true" data-icon="moon" />
      )}
    </button>
  );
}
