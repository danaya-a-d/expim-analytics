import { describe, expect, it } from "vitest";
import { formatMoney, formatPercent, parseRubles } from "./money";

describe("parseRubles", () => {
  it.each([
    ["1500", 150_000],
    ["1500,50", 150_050],
    ["1500.50", 150_050],
    ["1500,5", 150_050],
    ["0,05", 5],
    ["0", 0],
    [" 1 500,50 ", 150_050],
    ["1\u00a0234\u00a0567", 123_456_700],
    // На float: 19.99 * 100 = 1998.9999999999998, 1.005 * 100 = 100.49999999999999
    ["19,99", 1999],
    ["1,15", 115],
  ])("%j → %d коп.", (input, expected) => {
    expect(parseRubles(input)).toBe(expected);
  });

  it.each(["", " ", "-5", "abc", "1,505", "1.500,50", "1,5,0", "1 50", "12,", ",50", "1e3", "99999999999999999"])(
    "отклоняет %j",
    (input) => {
      expect(parseRubles(input)).toBeNull();
    },
  );
});

describe("форматирование", () => {
  it.each([
    [161_000, "1 610 ₽"],
    [150_050, "1 500,50 ₽"],
    [123_456_705, "1 234 567,05 ₽"],
    [-80_000, "−800 ₽"],
    [0, "0 ₽"],
  ])("%d коп. → %j", (kopecks, expected) => {
    expect(formatMoney(kopecks).replaceAll("\u00a0", " ")).toBe(expected);
  });

  it("проценты", () => {
    expect(formatPercent(1610 / 6900)).toBe("23,3%");
    expect(formatPercent(-0.5)).toBe("−50,0%");
    expect(formatPercent(-0.0001)).toBe("0,0%");
  });
});
