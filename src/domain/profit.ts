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
  marketplaceCode: "OZON" | "WB";
  marketplaceName: string;
}

export type ProfitView = "product" | "marketplace" | "both";

export interface ProfitGroup extends ProfitMetrics {
  key: string;
  label: string;
  /** Отсутствует, если группа не ограничена одним товаром */
  productId?: number;
  marketplaceId?: number;
}

export function totalExpenses(
  m: Pick<ProfitMetrics, "commission" | "logistics" | "advertising">,
): number {
  return m.commission + m.logistics + m.advertising;
}

/** Доля от выручки; null, если выручки нет. */
export function shareOf(amount: number, revenue: number): number | null {
  return revenue === 0 ? null : amount / revenue;
}

/** Сворачивает строки отчёта в группы, самые прибыльные сверху. Маржа — из сумм. */
export function groupProfit(
  rows: readonly ProfitReportRow[],
  view: ProfitView,
): ProfitGroup[] {
  const groups = new Map<string, ProfitGroup>();

  for (const row of rows) {
    const identity = identify(row, view);
    const group = groups.get(identity.key) ?? {
      ...identity,
      quantity: 0,
      revenue: 0,
      cost: 0,
      commission: 0,
      logistics: 0,
      advertising: 0,
      profit: 0,
      margin: null,
    };
    group.quantity += row.quantity;
    group.revenue += row.revenue;
    group.cost += row.cost;
    group.commission += row.commission;
    group.logistics += row.logistics;
    group.advertising += row.advertising;
    group.profit += row.profit;
    group.margin = shareOf(group.profit, group.revenue);
    groups.set(identity.key, group);
  }

  return [...groups.values()].sort(
    (a, b) => b.profit - a.profit || a.label.localeCompare(b.label, "ru"),
  );
}

function identify(row: ProfitReportRow, view: ProfitView) {
  const { productId, marketplaceId } = row;
  switch (view) {
    case "product":
      return { key: `p${productId}`, label: row.productName, productId };
    case "marketplace":
      return { key: `m${marketplaceId}`, label: row.marketplaceName, marketplaceId };
    case "both":
      return {
        key: `p${productId}m${marketplaceId}`,
        label: `${row.productName}, ${row.marketplaceName}`,
        productId,
        marketplaceId,
      };
  }
}
