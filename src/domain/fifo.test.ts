import { describe, expect, it } from "vitest";
import { rub } from "@/lib/money";
import { InsufficientStockError } from "./errors";
import { fifo, type FifoPurchase, type FifoResult, type FifoSale } from "./fifo";

const A = 1;
const B = 2;

// Данные из задания
const purchases: FifoPurchase[] = [
  { id: 1, productId: A, date: "2026-12-01", quantity: 1, unitCost: rub(800) },
  { id: 2, productId: A, date: "2026-12-03", quantity: 3, unitCost: rub(1000) },
  { id: 3, productId: B, date: "2026-12-04", quantity: 5, unitCost: rub(600) },
];
const OZON_A = 1;
const WB_A = 2;
const OZON_B = 3;
const sales: FifoSale[] = [
  { id: OZON_A, productId: A, date: "2026-12-05", quantity: 2 },
  { id: WB_A, productId: A, date: "2026-12-06", quantity: 1 },
  { id: OZON_B, productId: B, date: "2026-12-07", quantity: 2 },
];

function costOf(result: FifoResult, saleId: number): number {
  return result.allocations
    .filter((a) => a.saleId === saleId)
    .reduce((sum, a) => sum + a.quantity * a.unitCost, 0);
}

function stockOf(result: FifoResult, productId: number) {
  const batches = result.batches.filter((b) => b.productId === productId);
  return {
    quantity: batches.reduce((sum, b) => sum + b.remainingQty, 0),
    value: batches.reduce((sum, b) => sum + b.remainingValue, 0),
  };
}

function catchError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("Ожидалась ошибка, но функция завершилась успешно");
}

describe("fifo", () => {
  it("списывает продажу из двух партий: 2 шт. товара А = 1800 ₽", () => {
    const result = fifo(purchases, sales);

    expect(result.allocations.filter((a) => a.saleId === OZON_A)).toEqual([
      { saleId: OZON_A, purchaseId: 1, quantity: 1, unitCost: rub(800) },
      { saleId: OZON_A, purchaseId: 2, quantity: 1, unitCost: rub(1000) },
    ]);
    expect(costOf(result, OZON_A)).toBe(rub(1800));
    expect(costOf(result, WB_A)).toBe(rub(1000));
    expect(costOf(result, OZON_B)).toBe(rub(1200));
    expect(stockOf(result, A)).toEqual({ quantity: 1, value: rub(1000) });
    expect(stockOf(result, B)).toEqual({ quantity: 3, value: rub(1800) });
  });

  it("поступление задним числом меняет себестоимость", () => {
    // id больше остальных: запись внесена позже, но датирована раньше
    const backdated: FifoPurchase = {
      id: 4,
      productId: A,
      date: "2026-12-02",
      quantity: 1,
      unitCost: rub(500),
    };

    const result = fifo([...purchases, backdated], sales);

    expect(costOf(result, OZON_A)).toBe(rub(1300)); // было 1800
    expect(costOf(result, WB_A)).toBe(rub(1000));
    expect(stockOf(result, A)).toEqual({ quantity: 2, value: rub(2000) });
  });

  it("отклоняет продажу сверх остатка", () => {
    const oversell: FifoSale = { id: 10, productId: A, date: "2026-12-05", quantity: 5 };

    const error = catchError(() => fifo(purchases, [oversell]));

    expect(error).toBeInstanceOf(InsufficientStockError);
    expect(error).toMatchObject({
      code: "INSUFFICIENT_STOCK",
      productId: A,
      saleId: 10,
      saleDate: "2026-12-05",
      requested: 5,
      available: 4,
    });
    // Ровно остаток продать можно
    expect(() => fifo(purchases, [{ ...oversell, quantity: 4 }])).not.toThrow();
  });

  it("не списывает партии, поступившие позже продажи", () => {
    const early: FifoSale = { id: 11, productId: A, date: "2026-12-02", quantity: 2 };

    const error = catchError(() => fifo(purchases, [early]));

    expect(error).toBeInstanceOf(InsufficientStockError);
    expect(error).toMatchObject({ requested: 2, available: 1 });
  });

  it("поступление в день продажи доступно для этой продажи", () => {
    const sameDay: FifoSale = { id: 12, productId: A, date: "2026-12-03", quantity: 4 };

    expect(costOf(fifo(purchases, [sameDay]), 12)).toBe(rub(3800));
  });
});
