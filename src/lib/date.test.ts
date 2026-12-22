import { describe, expect, it } from "vitest";
import { fromIsoDate, toIsoDate } from "./date";

describe("конвертация дат", () => {
  it("строка превращается в полночь UTC и обратно без сдвига дня", () => {
    const date = fromIsoDate("2026-12-01");

    expect(date.getTime()).toBe(Date.UTC(2026, 11, 1));
    expect(toIsoDate(date)).toBe("2026-12-01");
  });

  it("день берётся по UTC и в конце суток", () => {
    expect(toIsoDate(new Date("2026-12-31T23:59:59.999Z"))).toBe("2026-12-31");
  });

  it.each(["2026-02-30", "01.12.2026", "2026-12-1", ""])(
    "отклоняет некорректную дату %j",
    (value) => {
      expect(() => fromIsoDate(value)).toThrow(RangeError);
    },
  );
});
