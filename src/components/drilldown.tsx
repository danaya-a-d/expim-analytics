"use client";

import { useState } from "react";
import { totalExpenses } from "@/domain/profit";
import { formatDate } from "@/lib/date";
import { formatMoney, formatPercent } from "@/lib/money";
import type { SaleDetails } from "@/server/sale-details";
import { Modal } from "./modal";

export type ExpenseKind = "commission" | "logistics" | "advertising";
export type Metric = "profit" | "revenue" | "cost" | "expenses" | "margin" | ExpenseKind;

export interface DrilldownQuery {
  title: string;
  metric: Metric;
  productId?: number;
  marketplaceId?: number;
}

export const EXPENSE_LABELS: Record<ExpenseKind, string> = {
  commission: "Комиссия",
  logistics: "Логистика",
  advertising: "Реклама",
};

function expensesByKind(sale: SaleDetails): Record<ExpenseKind, number> {
  const result = { commission: 0, logistics: 0, advertising: 0 };
  for (const { type, amount } of sale.expenses) {
    result[type.toLowerCase() as ExpenseKind] += amount;
  }
  return result;
}

function metricOf(sale: SaleDetails, metric: Exclude<Metric, "margin">): number {
  switch (metric) {
    case "profit":
    case "revenue":
    case "cost":
      return sale[metric];
    case "expenses":
      return totalExpenses(expensesByKind(sale));
    default:
      return expensesByKind(sale)[metric];
  }
}

function sumOf(sales: SaleDetails[], metric: Exclude<Metric, "margin">): number {
  return sales.reduce((sum, sale) => sum + metricOf(sale, metric), 0);
}

function formatMargin(profit: number, revenue: number): string {
  return revenue === 0 ? "нет выручки" : formatPercent(profit / revenue);
}

/** Окно «из чего сложилась цифра»: список продаж, из него — формула продажи. */
export function Drilldown({
  sales,
  query,
  initialSaleId,
  onClose,
}: {
  sales: SaleDetails[];
  /** Нет, если окно открыто сразу на продаже */
  query?: DrilldownQuery;
  initialSaleId?: number;
  onClose: () => void;
}) {
  const [saleId, setSaleId] = useState(initialSaleId);
  const sale = sales.find((s) => s.saleId === saleId);

  if (sale) {
    return (
      <Modal title={`Продажа от ${formatDate(sale.date)}`} onClose={onClose} closeOnBackdrop>
        {query && (
          <button type="button" className="button" onClick={() => setSaleId(undefined)}>
            Назад к списку
          </button>
        )}
        <SaleFormula sale={sale} />
      </Modal>
    );
  }
  if (!query) return null;

  const matching = sales.filter(
    (s) =>
      (query.productId === undefined || s.product.id === query.productId) &&
      (query.marketplaceId === undefined || s.marketplace.id === query.marketplaceId),
  );
  const { metric } = query;

  return (
    <Modal title={query.title} onClose={onClose} closeOnBackdrop>
      {matching.length === 0 ? (
        <p>За этот период таких продаж нет.</p>
      ) : (
        <>
          <p className="hint">Выберите продажу, чтобы увидеть расчёт её прибыли.</p>
          <ul className="sale-list">
            {matching.map((s) => (
              <li key={s.saleId}>
                <button type="button" onClick={() => setSaleId(s.saleId)}>
                  <span>
                    <b>
                      {s.product.name}, {s.quantity} шт.
                    </b>
                    <small>
                      {formatDate(s.date)}, {s.marketplace.name}
                    </small>
                  </span>
                  <span className="num">
                    {metric === "margin" ? (
                      <>
                        <b>{formatMargin(s.profit, s.revenue)}</b>
                        <small>
                          {formatMoney(s.profit)} из {formatMoney(s.revenue)}
                        </small>
                      </>
                    ) : (
                      <b className={metricOf(s, metric) < 0 ? "loss" : undefined}>
                        {formatMoney(metricOf(s, metric))}
                      </b>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="sum-line">
            <span>Итого</span>
            <b className="num">
              {metric === "margin"
                ? `${formatMoney(sumOf(matching, "profit"))} / ${formatMoney(sumOf(matching, "revenue"))} = ${formatMargin(sumOf(matching, "profit"), sumOf(matching, "revenue"))}`
                : formatMoney(sumOf(matching, metric))}
            </b>
          </p>
        </>
      )}
    </Modal>
  );
}

function SaleFormula({ sale }: { sale: SaleDetails }) {
  const expenses = expensesByKind(sale);
  return (
    <>
      <p className="hint">
        {sale.product.name}, {sale.marketplace.name}
      </p>
      <dl className="formula">
        <div className="formula-main">
          <dt>Выручка</dt>
          <dd>{formatMoney(sale.revenue)}</dd>
        </div>
        <div>
          <dt>
            {sale.quantity} шт. × {formatMoney(sale.unitPrice)}
          </dt>
        </div>

        <div className="formula-main">
          <dt>
            <i className="swatch cost" /> минус себестоимость по FIFO
          </dt>
          <dd>{formatMoney(-sale.cost)}</dd>
        </div>
        {sale.batches.map((b) => (
          <div key={b.purchaseId}>
            <dt>
              Партия от {formatDate(b.purchaseDate)}: {b.quantity} шт. × {formatMoney(b.unitCost)}
            </dt>
            <dd>{formatMoney(b.cost)}</dd>
          </div>
        ))}

        <div className="formula-main">
          <dt>
            <i className="swatch expenses" /> минус расходы
          </dt>
          <dd>{formatMoney(-sale.expensesTotal)}</dd>
        </div>
        {(Object.keys(EXPENSE_LABELS) as ExpenseKind[]).map((kind) => (
          <div key={kind}>
            <dt>{EXPENSE_LABELS[kind]}</dt>
            <dd>{formatMoney(expenses[kind])}</dd>
          </div>
        ))}

        <div className="formula-result">
          <dt>Прибыль</dt>
          <dd className={sale.profit < 0 ? "loss" : "gain"}>{formatMoney(sale.profit)}</dd>
        </div>
      </dl>
      <p className="hint">Маржа: {formatMargin(sale.profit, sale.revenue)}</p>
    </>
  );
}
