import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { STAGE_NAMES } from "./deals";
import type { Stage, Status } from "./queries";
import { StageChip, StatusChip } from "./StageChip";

describe("StageChip", () => {
  it.each<[Stage, string]>([
    ["new", "New"],
    ["qualified", "Qualified"],
    ["proposal", "Proposal"],
    ["negotiation", "Negotiation"],
    ["won", "Won"],
    ["lost", "Lost"],
  ])("names the %s stage as %s", (stage, name) => {
    render(<StageChip stage={stage} />);
    expect(screen.getByText(name)).toBeTruthy();
  });

  it("draws Won in the Won colors, which swap in dark mode", () => {
    render(<StageChip stage="won" />);
    expect(screen.getByText("Won").className).toMatch(/\bbg-won-fill\b.*\btext-won-ink\b/);
  });

  it.each<Stage>(["new", "qualified", "proposal"])(
    "keeps Midnight text on the bright %s fill in both modes",
    (stage) => {
      render(<StageChip stage={stage} />);
      expect(screen.getByText(STAGE_NAMES[stage]).className).toMatch(/\btext-midnight\b/);
    },
  );
});

describe("StatusChip", () => {
  it.each<[Status, string]>([
    ["lead", "Lead"],
    ["qualified", "Qualified"],
    ["customer", "Customer"],
  ])("names the %s status as %s", (status, name) => {
    render(<StatusChip status={status} />);
    expect(screen.getByText(name)).toBeTruthy();
  });
});
