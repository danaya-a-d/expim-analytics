import type { MarketplaceCode } from "@/generated/prisma/client";
import type { Db } from "./db";
import { periodSchema, type Period } from "./schemas";
import { toNumber } from "./to-number";

/** Деньги в копейках. */
export interface ProfitMetrics {
  quantity: number;
  revenue: number;
  cost: number;
  commission: number;
  logistics: number;
  advertising: number;
  profit: number;
  /** Доля от выручки (0.25 = 25%); null при нулевой выручке */
  margin: number | null;
}

export interface ProfitReportRow extends ProfitMetrics {
  productId: number;
  productName: string;
  marketplaceId: number;
  marketplaceCode: MarketplaceCode;
  marketplaceName: string;
}

export interface ProfitReport {
  rows: ProfitReportRow[];
  total: ProfitMetrics;
}

type MoneyField = Exclude<keyof ProfitMetrics, "margin">;
type RawMetrics = Record<MoneyField, bigint> & { margin: number | null };
type RawRow = RawMetrics &
  (
    | ({ isTotal: false } & Omit<ProfitReportRow, keyof ProfitMetrics>)
    | { isTotal: true }
  );

/**
 * Прибыль по товарам и площадкам за период, обе границы включительно.
 * Строки есть только для пар «товар + площадка», у которых были продажи.
 */
export async function getProfitReport(db: Db, input: Period): Promise<ProfitReport> {
  const { from, to } = periodSchema.parse(input);

  // Аллокации и расходы сворачиваются до одной строки на продажу ДО соединения:
  // иначе продажа из двух партий с тремя расходами размножилась бы в шесть строк.
  // Пустая группа () в GROUPING SETS — итог: его маржа считается из сумм.
  const raw = await db.$queryRaw<RawRow[]>`
    WITH period_sales AS (
      SELECT id, "listingId", quantity, quantity::bigint * "unitPrice" AS revenue
      FROM sales
      WHERE date BETWEEN ${from}::date AND ${to}::date
    ),
    sale_costs AS (
      SELECT a."saleId" AS sale_id, SUM(a.quantity::bigint * a."unitCost") AS cost
      FROM fifo_allocations a
      JOIN period_sales ps ON ps.id = a."saleId"
      GROUP BY a."saleId"
    ),
    sale_expense_totals AS (
      SELECT
        e."saleId" AS sale_id,
        SUM(e.amount) FILTER (WHERE e.type = 'COMMISSION')  AS commission,
        SUM(e.amount) FILTER (WHERE e.type = 'LOGISTICS')   AS logistics,
        SUM(e.amount) FILTER (WHERE e.type = 'ADVERTISING') AS advertising
      FROM sale_expenses e
      JOIN period_sales ps ON ps.id = e."saleId"
      GROUP BY e."saleId"
    ),
    grouped AS (
      SELECT
        GROUPING(p.id) = 1 AS "isTotal",
        p.id         AS "productId",
        p.name       AS "productName",
        m.id         AS "marketplaceId",
        m.code::text AS "marketplaceCode",
        m.name       AS "marketplaceName",
        COALESCE(SUM(ps.quantity), 0)::bigint   AS quantity,
        COALESCE(SUM(ps.revenue), 0)::bigint    AS revenue,
        COALESCE(SUM(c.cost), 0)::bigint        AS cost,
        COALESCE(SUM(e.commission), 0)::bigint  AS commission,
        COALESCE(SUM(e.logistics), 0)::bigint   AS logistics,
        COALESCE(SUM(e.advertising), 0)::bigint AS advertising
      FROM period_sales ps
      JOIN listings l     ON l.id = ps."listingId"
      JOIN products p     ON p.id = l."productId"
      JOIN marketplaces m ON m.id = l."marketplaceId"
      LEFT JOIN sale_costs c          ON c.sale_id = ps.id
      LEFT JOIN sale_expense_totals e ON e.sale_id = ps.id
      GROUP BY GROUPING SETS ((p.id, p.name, m.id, m.code, m.name), ())
    ),
    with_profit AS (
      SELECT *, revenue - cost - commission - logistics - advertising AS profit
      FROM grouped
    )
    SELECT *, profit::float8 / NULLIF(revenue, 0) AS margin
    FROM with_profit
    ORDER BY "isTotal", "productName", "productId", "marketplaceId"`;

  const rows: ProfitReportRow[] = [];
  let total: ProfitMetrics | undefined;
  for (const row of raw) {
    if (row.isTotal) {
      total = toMetrics(row);
    } else {
      rows.push({
        productId: row.productId,
        productName: row.productName,
        marketplaceId: row.marketplaceId,
        marketplaceCode: row.marketplaceCode,
        marketplaceName: row.marketplaceName,
        ...toMetrics(row),
      });
    }
  }
  // Группа () даёт строку даже для пустого периода.
  if (!total) throw new Error("Отчёт по прибыли не вернул итоговую строку");
  return { rows, total };
}

function toMetrics(row: RawMetrics): ProfitMetrics {
  return {
    quantity: toNumber(row.quantity),
    revenue: toNumber(row.revenue),
    cost: toNumber(row.cost),
    commission: toNumber(row.commission),
    logistics: toNumber(row.logistics),
    advertising: toNumber(row.advertising),
    profit: toNumber(row.profit),
    margin: row.margin,
  };
}
