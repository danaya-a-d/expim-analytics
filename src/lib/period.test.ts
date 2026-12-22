import { describe, expect, it } from "vitest";
import { todayInMoscow } from "./date";
import { resolvePeriod } from "./period";

const bounds = { from: "2026-12-01", to: "2026-12-07" };
const today = "2026-12-22";

describe("resolvePeriod", () => {
  it.each([
    [{}, { kind: "all", ...bounds }],
    [{ period: "чушь" }, { kind: "all", ...bounds }],
    [{ period: "month" }, { kind: "month", from: "2026-12-01", to: today }],
    [{ period: "week" }, { kind: "week", from: "2026-12-16", to: today }],
    [
      { period: "custom", from: "2026-12-06", to: "2026-12-07" },
      { kind: "custom", from: "2026-12-06", to: "2026-12-07" },
    ],
  ])("%j", (params, expected) => {
    expect(resolvePeriod(params, bounds, today)).toEqual(expected);
  });

  it.each([
    { period: "custom", from: "2026-12-07", to: "2026-12-06" },
    { period: "custom", from: "2026-02-30", to: "2026-12-06" },
    { period: "custom", from: "2026-12-07" },
  ])("некорректные даты %j: весь период и пояснение", (params) => {
    expect(resolvePeriod(params, bounds, today)).toMatchObject({
      kind: "all",
      ...bounds,
      error: expect.any(String),
    });
  });

  it("без операций весь период — сегодня", () => {
    expect(resolvePeriod({}, null, today)).toEqual({ kind: "all", from: today, to: today });
  });
});

it("сегодня считается по московскому времени", () => {
  expect(todayInMoscow(new Date("2026-12-21T21:30:00Z"))).toBe("2026-12-22");
  expect(todayInMoscow(new Date("2026-12-21T20:30:00Z"))).toBe("2026-12-21");
});
