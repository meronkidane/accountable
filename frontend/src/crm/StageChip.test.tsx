import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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
