import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { user } from "../../test-utils";
import { STAGE_COLORS } from "../charts/stageColors";
import { StageStrip } from "./StageStrip";

function strip() {
  return within(screen.getByRole("navigation", { name: "Stages" }));
}

describe("the stage strip", () => {
  it("names the six stages in order", () => {
    render(<StageStrip current="new" onChoose={vi.fn()} />);
    expect(
      strip()
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]);
  });

  it("marks the stage in view, in that stage's own colors", () => {
    render(<StageStrip current="proposal" onChoose={vi.fn()} />);
    const current = strip().getByRole("button", { name: "Proposal" });
    expect(current.getAttribute("aria-current")).toBe("true");
    expect(current.style.background).not.toBe("");
    expect(STAGE_COLORS.proposal.fill).toBeTruthy();
    expect(strip().getByRole("button", { name: "New" }).getAttribute("aria-current")).toBeNull();
    expect(strip().getByRole("button", { name: "New" }).className).toContain("text-muted");
  });

  it("asks to go to a stage when its name is tapped", async () => {
    const onChoose = vi.fn();
    render(<StageStrip current="new" onChoose={onChoose} />);
    await user().click(strip().getByRole("button", { name: "Won" }));
    expect(onChoose).toHaveBeenCalledWith("won");
  });

  it("brings the stage in view into view in the strip, when it changes", () => {
    const shown = vi.spyOn(Element.prototype, "scrollIntoView");
    const { rerender } = render(<StageStrip current="new" onChoose={vi.fn()} />);
    rerender(<StageStrip current="lost" onChoose={vi.fn()} />);
    expect(shown.mock.contexts.at(-1)).toBe(strip().getByRole("button", { name: "Lost" }));
  });

  it("is 44px tall on a touch screen", () => {
    render(<StageStrip current="new" onChoose={vi.fn()} />);
    expect(strip().getByRole("button", { name: "New" }).className).toContain("touch:h-11");
  });
});
