import { describe, expect, it } from "vitest";
import { msUntilNextDailyRun } from "./backup-scheduler";

describe("msUntilNextDailyRun", () => {
  it("schedules later the same day when current time is before target", () => {
    const now = new Date(2026, 10, 15, 2, 30, 0, 0);
    const ms = msUntilNextDailyRun(4, 0, now);
    expect(ms).toBe(90 * 60 * 1000);
  });

  it("schedules for the next day when current time equals target", () => {
    const now = new Date(2026, 10, 15, 4, 0, 0, 0);
    const ms = msUntilNextDailyRun(4, 0, now);
    expect(ms).toBe(24 * 60 * 60 * 1000);
  });

  it("schedules for the next day when current time is past target", () => {
    const now = new Date(2026, 10, 15, 18, 0, 0, 0);
    const ms = msUntilNextDailyRun(4, 0, now);
    expect(ms).toBe(10 * 60 * 60 * 1000);
  });

  it("skips to next day when within minDelayMs before target", () => {
    const now = new Date(2026, 10, 15, 3, 59, 58, 0);
    const ms = msUntilNextDailyRun(4, 0, now, 5_000);
    expect(ms).toBe(24 * 60 * 60 * 1000 + 2_000);
  });
});
