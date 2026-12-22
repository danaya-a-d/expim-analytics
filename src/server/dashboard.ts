import type { PrismaClient } from "@/generated/prisma/client";
import type { IsoDate } from "@/lib/date";
import { resolvePeriod, type PeriodParams } from "@/lib/period";
import { getOperationBounds, listPurchases, listSales } from "./lists";
import { getProfitReport } from "./profit-report";
import { getStockReport } from "./stock-report";

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

/**
 * Все данные страницы. RepeatableRead даёт запросам один снимок базы: если
 * рядом сохраняют продажу, карточки не разойдутся с таблицами.
 */
export async function getDashboard(prisma: PrismaClient, params: PeriodParams, today: IsoDate) {
  return prisma.$transaction(
    async (tx) => {
      const bounds = await getOperationBounds(tx);
      const period = resolvePeriod(params, bounds, today);
      const range = { from: period.from, to: period.to };

      const report = await getProfitReport(tx, range);
      const stock = await getStockReport(tx, period.to);
      const sales = await listSales(tx, range);
      const purchases = await listPurchases(tx, range);
      const products = await tx.product.findMany({ orderBy: { name: "asc" } });
      const listings = await tx.listing.findMany({
        include: { product: true, marketplace: true },
        orderBy: [{ product: { name: "asc" } }, { marketplaceId: "asc" }, { id: "asc" }],
      });

      return {
        today,
        period,
        hasOperations: bounds !== null,
        report,
        stock,
        sales,
        purchases,
        productOptions: products.map((p) => ({ id: p.id, label: p.name })),
        listingOptions: listings.map((l) => ({
          id: l.id,
          label: `${l.product.name}, ${l.marketplace.name}`,
        })),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
