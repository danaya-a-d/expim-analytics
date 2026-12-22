import { InsufficientStockError } from "./errors";

/** Деньги в копейках, даты — строки 'YYYY-MM-DD' (сравниваются лексикографически). */
export interface FifoPurchase {
  id: number;
  productId: number;
  date: string;
  quantity: number;
  unitCost: number;
}

export interface FifoSale {
  id: number;
  productId: number;
  date: string;
  quantity: number;
}

export interface FifoAllocation {
  saleId: number;
  purchaseId: number;
  quantity: number;
  unitCost: number;
}

export interface FifoBatch {
  purchaseId: number;
  productId: number;
  date: string;
  initialQty: number;
  remainingQty: number;
  unitCost: number;
  remainingValue: number;
}

export interface FifoResult {
  allocations: FifoAllocation[];
  batches: FifoBatch[];
}

/**
 * Распределяет продажи по партиям методом FIFO, независимо по каждому товару.
 *
 * Продажа списывает только партии, поступившие не позже её даты; поступление
 * того же дня считается более ранним. Внутри дня порядок задаёт id.
 *
 * @throws {InsufficientStockError} если на дату продажи не хватает товара
 * @throws {RangeError} если во входных данных некорректные числа или даты
 */
export function fifo(
  purchases: readonly FifoPurchase[],
  sales: readonly FifoSale[],
): FifoResult {
  purchases.forEach((p) => {
    assertDate(p.date, `Поступление ${p.id}`);
    assertInteger(p.quantity, 1, `Поступление ${p.id}: количество`);
    assertInteger(p.unitCost, 0, `Поступление ${p.id}: цена`);
  });
  sales.forEach((s) => {
    assertDate(s.date, `Продажа ${s.id}`);
    assertInteger(s.quantity, 1, `Продажа ${s.id}: количество`);
  });

  const batches: FifoBatch[] = [...purchases].sort(byDateThenId).map((p) => ({
    purchaseId: p.id,
    productId: p.productId,
    date: p.date,
    initialQty: p.quantity,
    remainingQty: p.quantity,
    unitCost: p.unitCost,
    remainingValue: p.quantity * p.unitCost,
  }));

  const batchesByProduct = new Map<number, FifoBatch[]>();
  for (const batch of batches) {
    const list = batchesByProduct.get(batch.productId);
    if (list) list.push(batch);
    else batchesByProduct.set(batch.productId, [batch]);
  }

  const allocations: FifoAllocation[] = [];

  for (const sale of [...sales].sort(byDateThenId)) {
    // `<=` и есть правило «поступление того же дня раньше продажи».
    const available = (batchesByProduct.get(sale.productId) ?? []).filter(
      (b) => b.date <= sale.date && b.remainingQty > 0,
    );
    const availableQty = available.reduce((sum, b) => sum + b.remainingQty, 0);

    if (availableQty < sale.quantity) {
      throw new InsufficientStockError({
        productId: sale.productId,
        saleId: sale.id,
        saleDate: sale.date,
        requested: sale.quantity,
        available: availableQty,
      });
    }

    let left = sale.quantity;
    for (const batch of available) {
      if (left === 0) break;
      const quantity = Math.min(left, batch.remainingQty);
      batch.remainingQty -= quantity;
      batch.remainingValue = batch.remainingQty * batch.unitCost;
      left -= quantity;
      allocations.push({
        saleId: sale.id,
        purchaseId: batch.purchaseId,
        quantity,
        unitCost: batch.unitCost,
      });
    }
  }

  return { allocations, batches };
}

function byDateThenId(
  a: { date: string; id: number },
  b: { date: string; id: number },
): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.id - b.id;
}

function assertDate(value: string, label: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`${label}: дата "${value}" не в формате YYYY-MM-DD`);
  }
}

function assertInteger(value: number, min: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new RangeError(`${label} должно быть целым числом не меньше ${min}, получено ${value}`);
  }
}
