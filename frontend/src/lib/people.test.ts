import { describe, expect, it } from "vitest";

import { initials, shownName } from "./people";

describe("initials", () => {
  it("takes the first and last words of a name", () => {
    expect(initials("Dana Reyes")).toBe("DR");
    expect(initials("Mary Ann Carter")).toBe("MC");
  });

  it("takes one letter for one word or an email", () => {
    expect(initials("Sam")).toBe("S");
    expect(initials("sam.carter@example.com")).toBe("S");
  });

  it("puts letters in capitals, accented ones included", () => {
    expect(initials("élodie durand")).toBe("ÉD");
  });
});

describe("shownName", () => {
  it("prefers the display name, then the other names Supabase has used", () => {
    expect(shownName({ display_name: "Dana Reyes", full_name: "D R" }, "dana@example.com")).toBe("Dana Reyes");
    expect(shownName({ full_name: "Dana Reyes" }, "dana@example.com")).toBe("Dana Reyes");
    expect(shownName({ name: "Dana Reyes" }, "dana@example.com")).toBe("Dana Reyes");
  });

  it("falls back to the email when there's no name, or only a blank one", () => {
    expect(shownName({}, "dana@example.com")).toBe("dana@example.com");
    expect(shownName({ display_name: "  " }, "dana@example.com")).toBe("dana@example.com");
    expect(shownName(undefined, "dana@example.com")).toBe("dana@example.com");
  });
});
