import { describe, expect, it } from "vitest";
import { CHART_HEIGHT, responseChartPaths } from "./response-chart";

describe("responseChartPaths", () => {
  it("draws the slowest answer at the top and spreads checks across the width", () => {
    const paths = responseChartPaths([100, 200]);

    expect(paths?.line).toBe("M0.0 59.0 L300.0 12.0");
    expect(paths?.area).toBe(`M0.0 59.0 L300.0 12.0 L300.0 ${CHART_HEIGHT} L0.0 ${CHART_HEIGHT} Z`);
  });

  it("skips failed checks but keeps their place in time", () => {
    expect(responseChartPaths([100, null, 100])?.line).toBe("M0.0 12.0 L300.0 12.0");
  });

  it("draws nothing until there are two answers", () => {
    expect(responseChartPaths([])).toBeNull();
    expect(responseChartPaths([120, null])).toBeNull();
  });
});
