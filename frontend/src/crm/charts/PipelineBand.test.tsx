import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderApp } from "../../test-utils";
import type { Dashboard } from "../queries";
import { PipelineBand } from "./PipelineBand";

const BAND: Dashboard["band"] = [
  { stage: "new", value: 120000, count: 4 },
  { stage: "qualified", value: 85500, count: 3 },
  { stage: "proposal", value: 40000, count: 1 },
  { stage: "negotiation", value: 0, count: 0 },
];

function blocks() {
  return within(screen.getByRole("link", { name: "Open the pipeline" }))
    .getAllByText(/^(New|Qualified|Proposal|Negotiation)$/)
    .map((name) => name.parentElement!);
}

describe("PipelineBand", () => {
  it("links to the pipeline", () => {
    renderApp(<PipelineBand stages={BAND} />);
    expect(screen.getByRole("link", { name: "Open the pipeline" }).getAttribute("href")).toBe("/pipeline");
  });

  it("shows each open stage with its value and deal count", () => {
    renderApp(<PipelineBand stages={BAND} />);
    expect(blocks().map((block) => block.textContent)).toEqual([
      "New$120,0004 deals",
      "Qualified$85,5003 deals",
      "Proposal$40,0001 deal",
      "Negotiation$00 deals",
    ]);
  });

  it("sizes each stage by its value", () => {
    renderApp(<PipelineBand stages={BAND} />);
    expect(blocks().map((block) => block.style.flexGrow)).toEqual(["120000", "85500", "40000", "0"]);
  });

  it("gives every stage the same room when the pipeline is empty", () => {
    renderApp(<PipelineBand stages={BAND.map((stage) => ({ ...stage, value: 0, count: 0 }))} />);
    expect(blocks().map((block) => block.style.flexGrow)).toEqual(["1", "1", "1", "1"]);
  });
});
