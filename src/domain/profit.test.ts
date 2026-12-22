import { describe, expect, it } from "vitest";
import { rub } from "@/lib/money";
import { groupProfit, totalExpenses, type ProfitReportRow } from "./profit";

function row(
  product: [number, string],
  marketplace: [number, "OZON" | "WB", string],
  [quantity, revenue, cost, commission, logistics, advertising]: number[],
): ProfitReportRow {
  const profit = revenue - cost - commission - logistics - advertising;
  return {
    productId: product[0],
    productName: product[1],
    marketplaceId: marketplace[0],
    marketplaceCode: marketplace[1],
    marketplaceName: marketplace[2],
    quantity,
    revenue: rub(revenue),
    cost: rub(cost),
    commission: rub(commission),
    logistics: rub(logistics),
    advertising: rub(advertising),
    profit: rub(profit),
    margin: revenue ? profit / revenue : null,
  };
}

const A: [number, string] = [1, "Товар А"];
const B: [number, string] = [2, "Товар Б"];
const OZON: [number, "OZON", string] = [1, "OZON", "Ozon"];
const WB: [number, "WB", string] = [2, "WB", "Wildberries"];

// Отчёт по данным из задания
const rows = [
  row(A, OZON, [2, 3000, 1800, 300, 100, 150]),
  row(A, WB, [1, 1500, 1000, 150, 50, 100]),
  row(B, OZON, [2, 2400, 1200, 240, 120, 80]),
];

describe("groupProfit", () => {
  it("по товарам: складывает площадки, маржа из сумм", () => {
    const [a, b] = groupProfit(rows, "product");

    expect(a).toMatchObject({ label: "Товар А", quantity: 3, revenue: rub(4500), cost: rub(2800), profit: rub(850) });
    expect(totalExpenses(a)).toBe(rub(850));
    // 850 / 4500; среднее из 21,7% и 13,3% дало бы 17,5%
    expect(a.margin).toBeCloseTo(0.1889, 4);
    expect(b).toMatchObject({ label: "Товар Б", profit: rub(760) });
  });

  it("по площадкам: складывает товары, маржа из сумм", () => {
    const [ozon, wb] = groupProfit(rows, "marketplace");

    expect(ozon).toMatchObject({ label: "Ozon", quantity: 4, revenue: rub(5400), cost: rub(3000), profit: rub(1410) });
    expect(ozon.margin).toBeCloseTo(0.2611, 4);
    expect(wb).toMatchObject({ label: "Wildberries", profit: rub(200) });
  });

  it("товар + площадка: строки не склеиваются, сверху самые прибыльные", () => {
    expect(groupProfit(rows, "both").map((g) => [g.label, g.profit])).toEqual([
      ["Товар Б, Ozon", rub(760)],
      ["Товар А, Ozon", rub(650)],
      ["Товар А, Wildberries", rub(200)],
    ]);
  });

  it("убыток без выручки: маржа null", () => {
    const [group] = groupProfit([row(B, WB, [1, 0, 600, 10, 0, 0])], "product");

    expect(group).toMatchObject({ profit: -rub(610), margin: null });
  });

  it("пустой отчёт даёт пустой список", () => {
    expect(groupProfit([], "product")).toEqual([]);
  });
});
