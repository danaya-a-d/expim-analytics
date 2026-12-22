import { toIsoDate, type IsoDate } from "@/lib/date";
import type { Db } from "./db";
import { isoDateSchema } from "./schemas";
import { toNumber } from "./to-number";

/** Деньги в копейках. */
export interface StockBatch {
  purchaseId: number;
  productId: number;
  productName: string;
  date: IsoDate;
  unitCost: number;
  initialQty: number;
  remainingQty: number;
  remainingValue: number;
}

export interface StockProduct {
  productId: number;
  productName: string;
  quantity: number;
  value: number;
}

export interface StockReport {
  /** Все партии, поступившие к дате, включая полностью распроданные */
  batches: StockBatch[];
  products: StockProduct[];
  total: { quantity: number; value: number };
}

type RawBatch = Omit<StockBatch, "date" | "remainingQty" | "remainingValue"> & {
  date: Date;
  remainingQty: bigint;
  remainingValue: bigint;
};

/** Остатки на конец дня `to`: более поздние поступления и продажи не учитываются. */
export async function getStockReport(db: Db, to: IsoDate): Promise<StockReport> {
  const date = isoDateSchema.parse(to);

  const raw = await db.$queryRaw<RawBatch[]>`
    WITH sold AS (
      SELECT a."purchaseId" AS purchase_id, SUM(a.quantity) AS quantity
      FROM fifo_allocations a
      JOIN sales s ON s.id = a."saleId"
      WHERE s.date <= ${date}::date
      GROUP BY a."purchaseId"
    )
    SELECT
      pu.id         AS "purchaseId",
      p.id          AS "productId",
      p.name        AS "productName",
      pu.date       AS date,
      pu."unitCost" AS "unitCost",
      pu.quantity   AS "initialQty",
      pu.quantity - COALESCE(sold.quantity, 0) AS "remainingQty",
      ((pu.quantity - COALESCE(sold.quantity, 0)) * pu."unitCost")::bigint AS "remainingValue"
    FROM purchases pu
    JOIN products p ON p.id = pu."productId"
    LEFT JOIN sold  ON sold.purchase_id = pu.id
    WHERE pu.date <= ${date}::date
    ORDER BY p.name, p.id, pu.date, pu.id`;

  const batches = raw.map((b) => ({
    ...b,
    date: toIsoDate(b.date),
    remainingQty: toNumber(b.remainingQty),
    remainingValue: toNumber(b.remainingValue),
  }));

  const products = new Map<number, StockProduct>();
  const total = { quantity: 0, value: 0 };
  for (const b of batches) {
    const product = products.get(b.productId) ?? {
      productId: b.productId,
      productName: b.productName,
      quantity: 0,
      value: 0,
    };
    product.quantity += b.remainingQty;
    product.value += b.remainingValue;
    products.set(b.productId, product);
    total.quantity += b.remainingQty;
    total.value += b.remainingValue;
  }

  return { batches, products: [...products.values()], total };
}
