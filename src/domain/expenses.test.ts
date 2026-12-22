import { describe, expect, it } from "vitest";
import { rub } from "@/lib/money";
import { describeExpenses } from "./expenses";
import type { ProfitReportRow } from "./profit";

const MARKETPLACES = { OZON: [1, "Ozon"], WB: [2, "Wildberries"] } as const;

function row(
  code: "OZON" | "WB",
  revenue: number,
  commission: number,
  logistics: number,
  advertising: number,
): ProfitReportRow {
  const profit = rub(revenue - commission - logistics - advertising);
  return {
    productId: 1,
    productName: "Товар",
    marketplaceId: MARKETPLACES[code][0],
    marketplaceCode: code,
    marketplaceName: MARKETPLACES[code][1],
    quantity: 1,
    revenue: rub(revenue),
    cost: 0,
    commission: rub(commission),
    logistics: rub(logistics),
    advertising: rub(advertising),
    profit,
    margin: revenue ? profit / rub(revenue) : null,
  };
}

function text(rows: ProfitReportRow[]): string[] {
  return describeExpenses(rows).map((s) => s.replaceAll("\u00a0", " "));
}

describe("describeExpenses", () => {
  it("данные из задания", () => {
    expect(
      text([row("OZON", 3000, 300, 100, 150), row("WB", 1500, 150, 50, 100), row("OZON", 2400, 240, 120, 80)]),
    ).toEqual([
      "Больше всего уходит на комиссию: 690 ₽, 10,0% выручки.",
      "Самая высокая доля расходов у Wildberries: 20,0% выручки площадки.",
    ]);
  });

  it("пустой период", () => {
    expect(text([])).toEqual([]);
  });

  it("продажи без расходов", () => {
    expect(text([row("OZON", 1000, 0, 0, 0)])).toEqual(["Расходов за этот период нет."]);
  });

  it("одна площадка", () => {
    expect(text([row("OZON", 1000, 100, 50, 0)])).toEqual([
      "Больше всего уходит на комиссию: 100 ₽, 10,0% выручки.",
      "Доля расходов Ozon: 15,0% выручки, сравнить её не с чем.",
    ]);
  });

  it("равные виды и равные доли площадок", () => {
    // 30/300 и 10/100: суммы разные, доли одинаковые
    expect(text([row("OZON", 300, 15, 15, 0), row("WB", 100, 5, 5, 0)])).toEqual([
      "Больше всего уходит на комиссию и логистику: по 20 ₽, по 5,0% выручки.",
      "Доля расходов Ozon и Wildberries одинаковая: 10,0% выручки.",
    ]);
  });

  it("нулевая выручка у всех", () => {
    expect(text([row("WB", 0, 0, 70, 0)])).toEqual([
      "Больше всего уходит на логистику: 70 ₽. Выручки за период не было, долю посчитать нельзя.",
    ]);
  });

  it("нулевая выручка у одной из площадок", () => {
    expect(text([row("OZON", 1000, 100, 0, 0), row("WB", 0, 0, 70, 0)])).toEqual([
      "Больше всего уходит на комиссию: 100 ₽, 10,0% выручки.",
      "Доля расходов Ozon: 10,0% выручки, сравнить её не с чем.",
      "У Wildberries расходы 70 ₽ без выручки.",
    ]);
  });
});
