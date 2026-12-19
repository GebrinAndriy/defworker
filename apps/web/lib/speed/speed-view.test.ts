import { describe, expect, it } from "vitest";
import { speedView } from "./speed-view";

const day = (date: string) => new Date(`${date}T05:00:00Z`);

describe("speedView", () => {
  it("shows the latest score, the main content time and the change since the first run", () => {
    expect(
      speedView([
        { measuredAt: day("2026-11-27"), score: 74, lcpMs: 3900 },
        { measuredAt: day("2026-12-04"), score: null, lcpMs: null },
        { measuredAt: day("2026-12-11"), score: 91, lcpMs: 1834 },
      ]),
    ).toEqual({ rating: "good", score: "91 of 100", detail: "Main content shows in 1.8 s, up 17 points since 27 Nov.", bars: [74, 91] });
  });

  it("names the day of a single run", () => {
    expect(speedView([{ measuredAt: day("2026-12-11"), score: 42, lcpMs: 7200 }])).toEqual({ rating: "poor", score: "42 of 100", detail: "Main content shows in 7.2 s, measured 11 Dec.", bars: [42] });
  });

  it("says when nothing was measured yet, or when PageSpeed could not load the site", () => {
    expect(speedView([]).detail).toBe("Measured once a week; the first result is on its way.");
    expect(speedView([{ measuredAt: day("2026-12-11"), score: null, lcpMs: null }])).toEqual({ rating: null, score: "–", detail: "PageSpeed could not load the site; it tries again next week.", bars: [] });
  });
});
