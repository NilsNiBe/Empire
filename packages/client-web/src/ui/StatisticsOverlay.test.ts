import { describe, expect, it } from "vitest";
import { axisSteps, spreadLabels } from "./StatisticsOverlay";

describe("statistics chart", () => {
  it("uses round axis steps that cover all values", () => {
    expect(axisSteps(0, 11)).toEqual([0, 5, 10, 15]);
    expect(axisSteps(0, 1)).toEqual([0, 1]);
    expect(axisSteps(-30, 90)).toEqual([-50, 0, 50, 100]);
  });

  it("keeps names at the line ends apart without changing their order", () => {
    expect(spreadLabels([100, 20, 102], 15)).toEqual([100, 20, 115]);
  });
});
