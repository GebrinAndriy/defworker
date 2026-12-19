import { describe, expect, it, vi } from "vitest";
import { runSpeedChecks, SPEED_RECHECK_HOURS, speedRating, speedSummary, type SpeedRepository } from "./speed";

const now = new Date("2026-12-18T05:00:00Z");
const weeksAgo = (weeks: number) => new Date(now.getTime() - weeks * 7 * 24 * 60 * 60_000);

describe("speedRating", () => {
  it.each([
    [100, "good"],
    [90, "good"],
    [89, "average"],
    [50, "average"],
    [49, "poor"],
    [0, "poor"],
  ])("rates %i as %s", (score, rating) => {
    expect(speedRating(score)).toBe(rating);
  });
});

describe("speedSummary", () => {
  it("takes the newest successful run and the change since the oldest one", () => {
    const summary = speedSummary([
      { measuredAt: weeksAgo(3), score: 74, lcpMs: 3900 },
      { measuredAt: weeksAgo(2), score: null, lcpMs: null },
      { measuredAt: weeksAgo(1), score: 91, lcpMs: 1800 },
      { measuredAt: now, score: null, lcpMs: null },
    ]);

    expect(summary).toEqual({ latest: { measuredAt: weeksAgo(1), score: 91, lcpMs: 1800 }, change: 17 });
  });

  it("has no change with one run, and nothing without a successful run", () => {
    expect(speedSummary([{ measuredAt: now, score: 62, lcpMs: 4100 }])?.change).toBeNull();
    expect(speedSummary([{ measuredAt: now, score: null, lcpMs: null }])).toBeNull();
    expect(speedSummary([])).toBeNull();
  });
});

describe("runSpeedChecks", () => {
  it("saves measured and unreachable sites, and skips saving when PageSpeed itself failed", async () => {
    const saved: unknown[] = [];
    const speed: SpeedRepository = {
      dueForCheck: vi.fn(async () => [
        { siteId: "s1", url: "https://shop.example" },
        { siteId: "s2", url: "https://broken.example" },
        { siteId: "s3", url: "https://quota.example" },
      ]),
      save: vi.fn(async (siteId, measuredAt, measurement) => void saved.push({ siteId, measuredAt, measurement })),
    };
    const measure = vi.fn(async (url: string) => {
      if (url.includes("broken")) return null;
      if (url.includes("quota")) throw new Error("PageSpeed answered 429");
      return { score: 91, lcpMs: 1800 };
    });
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await runSpeedChecks({ speed, measure, now: () => now }, { limit: 20, concurrency: 2 })).toEqual({ measured: 1, unreachable: 1, failed: 1 });
    expect(speed.dueForCheck).toHaveBeenCalledWith(new Date(now.getTime() - SPEED_RECHECK_HOURS * 60 * 60_000), 20);
    expect(saved).toHaveLength(2);
    expect(saved).toEqual(
      expect.arrayContaining([
        { siteId: "s1", measuredAt: now, measurement: { score: 91, lcpMs: 1800 } },
        { siteId: "s2", measuredAt: now, measurement: null },
      ]),
    );
  });
});
