import { fromIsoDate, toIsoDate, type IsoDate } from "@/lib/date";
import type { Db } from "./db";
import { saleDetailsInclude, toSaleDetails, type SaleDetails } from "./sale-details";
import { periodSchema, type Period } from "./schemas";

/** Деньги в копейках. */
export interface PurchaseListItem {
  id: number;
  date: IsoDate;
  productName: string;
  quantity: number;
  unitCost: number;
  total: number;
}

function dateFilter(input: Period) {
  const { from, to } = periodSchema.parse(input);
  return { gte: fromIsoDate(from), lte: fromIsoDate(to) };
}

/** Продажи за период включительно, новые сверху, сразу с расшифровкой прибыли. */
export async function listSales(db: Db, period: Period): Promise<SaleDetails[]> {
  const sales = await db.sale.findMany({
    where: { date: dateFilter(period) },
    include: saleDetailsInclude,
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  return sales.map(toSaleDetails);
}

/** Поступления за период включительно, новые сверху. */
export async function listPurchases(db: Db, period: Period): Promise<PurchaseListItem[]> {
  const purchases = await db.purchase.findMany({
    where: { date: dateFilter(period) },
    include: { product: true },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  return purchases.map((p) => ({
    id: p.id,
    date: toIsoDate(p.date),
    productName: p.product.name,
    quantity: p.quantity,
    unitCost: p.unitCost,
    total: p.quantity * p.unitCost,
  }));
}

/** Даты первой и последней операции; null, если операций нет. */
export async function getOperationBounds(
  db: Db,
): Promise<{ from: IsoDate; to: IsoDate } | null> {
  const range = { _min: { date: true }, _max: { date: true } } as const;
  const purchases = await db.purchase.aggregate(range);
  const sales = await db.sale.aggregate(range);

  const dates = [purchases._min.date, purchases._max.date, sales._min.date, sales._max.date]
    .filter((d) => d !== null)
    .map(toIsoDate)
    .sort();
  return dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null;
}
