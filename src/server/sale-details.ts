import type { ExpenseType, MarketplaceCode, Prisma } from "@/generated/prisma/client";
import { toIsoDate, type IsoDate } from "@/lib/date";
import type { Db } from "./db";

/** Деньги в копейках. */
export interface SaleDetails {
  saleId: number;
  date: IsoDate;
  product: { id: number; name: string };
  marketplace: { id: number; code: MarketplaceCode; name: string };
  quantity: number;
  unitPrice: number;
  revenue: number;
  /** Партии, из которых списан товар, в порядке списания */
  batches: {
    purchaseId: number;
    purchaseDate: IsoDate;
    quantity: number;
    unitCost: number;
    cost: number;
  }[];
  cost: number;
  expenses: { type: ExpenseType; amount: number }[];
  expensesTotal: number;
  profit: number;
}

/** Всё, что нужно toSaleDetails. */
export const saleDetailsInclude = {
  listing: { include: { product: true, marketplace: true } },
  expenses: { orderBy: [{ type: "asc" }, { id: "asc" }] },
  allocations: {
    include: { purchase: true },
    orderBy: [{ purchase: { date: "asc" } }, { purchaseId: "asc" }],
  },
} satisfies Prisma.SaleInclude;

type SaleWithDetails = Prisma.SaleGetPayload<{ include: typeof saleDetailsInclude }>;

/** Расшифровка прибыли одной продажи; null, если продажи нет. */
export async function getSaleDetails(db: Db, saleId: number): Promise<SaleDetails | null> {
  const sale = await db.sale.findUnique({
    where: { id: saleId },
    include: saleDetailsInclude,
  });
  return sale && toSaleDetails(sale);
}

export function toSaleDetails(sale: SaleWithDetails): SaleDetails {
  const revenue = sale.quantity * sale.unitPrice;
  const batches = sale.allocations.map((a) => ({
    purchaseId: a.purchaseId,
    purchaseDate: toIsoDate(a.purchase.date),
    quantity: a.quantity,
    unitCost: a.unitCost,
    cost: a.quantity * a.unitCost,
  }));
  const cost = batches.reduce((sum, b) => sum + b.cost, 0);
  const expensesTotal = sale.expenses.reduce((sum, e) => sum + e.amount, 0);

  return {
    saleId: sale.id,
    date: toIsoDate(sale.date),
    product: { id: sale.listing.product.id, name: sale.listing.product.name },
    marketplace: {
      id: sale.listing.marketplace.id,
      code: sale.listing.marketplace.code,
      name: sale.listing.marketplace.name,
    },
    quantity: sale.quantity,
    unitPrice: sale.unitPrice,
    revenue,
    batches,
    cost,
    expenses: sale.expenses.map(({ type, amount }) => ({ type, amount })),
    expensesTotal,
    profit: revenue - cost - expensesTotal,
  };
}
