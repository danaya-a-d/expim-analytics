"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import {
  describeExpenses,
  EXPENSE_KINDS,
  EXPENSE_LABELS,
  type ExpenseKind,
} from "@/domain/expenses";
import {
  groupProfit,
  shareOf,
  totalExpenses,
  type ProfitMetrics,
  type ProfitView,
} from "@/domain/profit";
import { formatDate } from "@/lib/date";
import { formatMoney, formatPercent } from "@/lib/money";
import type { DashboardData } from "@/server/dashboard";
import { Drilldown, type DrilldownQuery } from "./drilldown";
import { PurchaseForm, ResetForm, SaleForm } from "./operation-forms";
import { PeriodPicker } from "./period-picker";
import { useUrlChoice } from "./url-state";

type OpenDialog =
  | { type: "drilldown"; query: DrilldownQuery }
  | { type: "sale"; saleId: number }
  | { type: "add-sale" | "add-purchase" | "reset" };

type OpenQuery = (query: DrilldownQuery) => void;

const formatMargin = (margin: number | null) =>
  margin === null ? "нет выручки" : formatPercent(margin);

export function Dashboard({ data }: { data: DashboardData }) {
  const { period, report, stock, sales, purchases } = data;
  const [dialog, setDialog] = useState<OpenDialog>();
  const [notice, setNotice] = useState<{ message: string; date?: string }>();

  const openQuery: OpenQuery = (query) => setDialog({ type: "drilldown", query });
  const close = () => setDialog(undefined);
  const form = { today: data.today, onSaved: setNotice, onClose: close };
  const outside = notice?.date && (notice.date < period.from || notice.date > period.to);

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <h1>EXPIM</h1>
          <div className="top-actions">
            <button
              type="button"
              className="button on-dark"
              onClick={() => setDialog({ type: "add-purchase" })}
            >
              Добавить поступление
            </button>
            <button
              type="button"
              className="button on-dark solid"
              onClick={() => setDialog({ type: "add-sale" })}
            >
              Добавить продажу
            </button>
          </div>
        </div>
      </header>

      <main>
        <PeriodPicker period={period} />

        <div role="status">
          {notice && (
            <p className="notice">
              {notice.message}.
              {outside && " Дата вне выбранного периода, поэтому в списке операций её не видно."}{" "}
              <button type="button" className="link" onClick={() => setNotice(undefined)}>
                Скрыть
              </button>
            </p>
          )}
        </div>

        {data.productOptions.length === 0 ? (
          <p className="empty">
            В базе пока нет ни товаров, ни операций.{" "}
            <button type="button" className="link" onClick={() => setDialog({ type: "reset" })}>
              Загрузить данные из задания
            </button>
          </p>
        ) : sales.length === 0 ? (
          <p className="empty">
            {!data.hasOperations
              ? "Операций пока нет. Начните с поступления товара."
              : `С ${formatDate(period.from)} по ${formatDate(period.to)} продаж не было, поэтому показатели нулевые. `}
            {data.hasOperations && period.kind !== "all" && (
              <Link href="/">Показать весь период</Link>
            )}
          </p>
        ) : (
          <p className="hint tap-hint">Нажмите на показатель, чтобы увидеть расчёт</p>
        )}

        <Summary total={report.total} stock={stock} to={period.to} onOpen={openQuery} />
        <ProfitSection data={data} onOpen={openQuery} />
        <ExpenseSection data={data} onOpen={openQuery} />
        <StockSection stock={stock} to={period.to} />
        <Operations
          sales={sales}
          purchases={purchases}
          onOpenSale={(saleId) => setDialog({ type: "sale", saleId })}
        />
      </main>

      <footer>
        <p>Возвраты пока не учитываются ни в прибыли, ни в остатках.</p>
        <button type="button" className="button" onClick={() => setDialog({ type: "reset" })}>
          Вернуть данные из задания
        </button>
      </footer>

      {dialog?.type === "drilldown" && (
        <Drilldown sales={sales} query={dialog.query} onClose={close} />
      )}
      {dialog?.type === "sale" && (
        <Drilldown sales={sales} initialSaleId={dialog.saleId} onClose={close} />
      )}
      {dialog?.type === "add-sale" && <SaleForm {...form} options={data.listingOptions} />}
      {dialog?.type === "add-purchase" && <PurchaseForm {...form} options={data.productOptions} />}
      {dialog?.type === "reset" && <ResetForm onSaved={setNotice} onClose={close} />}
    </>
  );
}

function Summary({
  total,
  stock,
  to,
  onOpen,
}: {
  total: ProfitMetrics;
  stock: DashboardData["stock"];
  to: string;
  onOpen: OpenQuery;
}) {
  const expenses = totalExpenses(total);
  const isLoss = total.profit < 0;
  return (
    <section aria-labelledby="summary-title" className="summary">
      <h2 id="summary-title" className="visually-hidden">
        Главные показатели
      </h2>
      <div className="equation">
        <button
          type="button"
          className="figure main"
          onClick={() => onOpen({ title: "Из чего сложилась прибыль", metric: "profit" })}
        >
          <span>{isLoss ? "Убыток" : "Прибыль"}</span>
          <strong className={isLoss ? "loss" : "gain"}>
            {formatMoney(Math.abs(total.profit))}
          </strong>
        </button>
        <button
          type="button"
          className="figure"
          onClick={() => onOpen({ title: "Из чего сложилась выручка", metric: "revenue" })}
        >
          <span>Выручка</span>
          <strong>{formatMoney(total.revenue)}</strong>
        </button>
        <button
          type="button"
          className="figure"
          onClick={() => onOpen({ title: "Из чего сложилась себестоимость", metric: "cost" })}
        >
          <span>
            <i className="swatch cost" /> Себестоимость
          </span>
          <strong>{formatMoney(total.cost)}</strong>
        </button>
        <button
          type="button"
          className="figure"
          onClick={() => onOpen({ title: "Из чего сложились расходы", metric: "expenses" })}
        >
          <span>
            <i className="swatch expenses" /> Расходы
          </span>
          <strong>{formatMoney(expenses)}</strong>
        </button>
        <RevenueStrip total={total} expenses={expenses} />
      </div>
      <div className="side-figures">
        <button
          type="button"
          className="figure"
          onClick={() => onOpen({ title: "Как посчитана маржа", metric: "margin" })}
        >
          <span>Маржа</span>
          <strong className={isLoss ? "loss" : undefined}>{formatMargin(total.margin)}</strong>
          <small>доля прибыли в выручке</small>
        </button>
        <a className="figure" href="#stock">
          <span>Деньги в остатках</span>
          <strong>{formatMoney(stock.total.value)}</strong>
          <small>
            {stock.total.quantity} шт. на {formatDate(to)}
          </small>
        </a>
      </div>
    </section>
  );
}

/** Куда ушла выручка. Числа уже есть в карточках, поэтому полоса скрыта от скринридера. */
function RevenueStrip({ total, expenses }: { total: ProfitMetrics; expenses: number }) {
  const spent = total.cost + expenses;
  const scale = Math.max(total.revenue, spent);
  if (scale === 0) return null;
  const width = (amount: number) => ({ width: `${(amount / scale) * 100}%` });
  const isLoss = total.profit < 0;
  return (
    <div className="strip-block">
      <div className="strip" aria-hidden="true">
        <i className="cost" style={width(total.cost)} />
        <i className="expenses" style={width(expenses)} />
        {total.profit > 0 && <i className="profit" style={width(total.profit)} />}
        {isLoss && <b style={{ left: `${(total.revenue / scale) * 100}%` }} />}
      </div>
      <p>
        {isLoss
          ? `Себестоимость и расходы больше выручки на ${formatMoney(-total.profit)}. Черта на полосе отмечает выручку.`
          : "Полоса показывает всю выручку: себестоимость, расходы и то, что осталось прибылью."}
      </p>
    </div>
  );
}

const VIEWS: readonly ProfitView[] = ["product", "marketplace", "both"];
const VIEW_LABELS: Record<ProfitView, string> = {
  product: "По товарам",
  marketplace: "По площадкам",
  both: "Товар + площадка",
};

function ProfitSection({ data, onOpen }: { data: DashboardData; onOpen: OpenQuery }) {
  const [view, setView] = useUrlChoice("view", VIEWS);
  const groups = groupProfit(data.report.rows, view);
  if (groups.length === 0) return null;

  return (
    <section aria-labelledby="profit-title">
      <div className="section-head">
        <h2 id="profit-title">Прибыль</h2>
        <div className="segmented" role="group" aria-label="Разрез прибыли">
          {VIEWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
            >
              {VIEW_LABELS[option]}
            </button>
          ))}
        </div>
      </div>
      <table className="data stacked">
        <thead>
          <tr>
            <th scope="col">{view === "marketplace" ? "Площадка" : "Товар"}</th>
            <th scope="col">Продано</th>
            <th scope="col">Выручка</th>
            <th scope="col">Себестоимость</th>
            <th scope="col">Расходы</th>
            <th scope="col">Прибыль</th>
            <th scope="col">Маржа</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.key} className="clickable">
              <th scope="row">
                <button
                  type="button"
                  className="row-button"
                  onClick={() =>
                    onOpen({
                      title: `Прибыль: ${g.label}`,
                      metric: "profit",
                      productId: g.productId,
                      marketplaceId: g.marketplaceId,
                    })
                  }
                >
                  {g.label}
                </button>
              </th>
              <ProfitCells metrics={g} />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Итого</th>
            <ProfitCells metrics={data.report.total} />
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

function ProfitCells({ metrics }: { metrics: ProfitMetrics }) {
  const tone = metrics.profit < 0 ? "loss" : "gain";
  return (
    <>
      <td data-label="Продано">{metrics.quantity} шт.</td>
      <td data-label="Выручка">{formatMoney(metrics.revenue)}</td>
      <td data-label="Себестоимость">{formatMoney(metrics.cost)}</td>
      <td data-label="Расходы">{formatMoney(totalExpenses(metrics))}</td>
      <td data-label="Прибыль">
        <b className={tone}>{formatMoney(metrics.profit)}</b>
      </td>
      <td data-label="Маржа">{formatMargin(metrics.margin)}</td>
    </>
  );
}

function ExpenseSection({ data, onOpen }: { data: DashboardData; onOpen: OpenQuery }) {
  const marketplaces = groupProfit(data.report.rows, "marketplace").sort(
    (a, b) => (a.marketplaceId ?? 0) - (b.marketplaceId ?? 0),
  );
  if (marketplaces.length === 0) return null;
  const columns: { label: string; metrics: ProfitMetrics; marketplaceId?: number }[] = [
    ...marketplaces.map((m) => ({ label: m.label, metrics: m, marketplaceId: m.marketplaceId })),
    { label: "Всего", metrics: data.report.total },
  ];
  const rows: { label: string; metric: ExpenseKind | "expenses" }[] = [
    ...EXPENSE_KINDS.map((kind) => ({ label: EXPENSE_LABELS[kind], metric: kind })),
    { label: "Все расходы", metric: "expenses" },
  ];

  return (
    <section aria-labelledby="expenses-title">
      <div className="section-head">
        <h2 id="expenses-title">Расходы</h2>
        <p className="hint">Процент показывает долю от выручки площадки.</p>
      </div>
      <p className="insight">{describeExpenses(data.report.rows).join(" ")}</p>
      <div className="table-scroll">
        <table className="data matrix">
          <thead>
            <tr>
              <th scope="col">Вид</th>
              {columns.map((c) => (
                <th scope="col" key={c.label}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, metric }) => (
              <tr key={metric} className={metric === "expenses" ? "total" : undefined}>
                <th scope="row">{label}</th>
                {columns.map((c) => {
                  const amount =
                    metric === "expenses" ? totalExpenses(c.metrics) : c.metrics[metric];
                  const share = shareOf(amount, c.metrics.revenue);
                  return (
                    <td key={c.label}>
                      <button
                        type="button"
                        className="cell-button"
                        onClick={() =>
                          onOpen({
                            title: `${label}: ${c.marketplaceId === undefined ? "все площадки" : c.label}`,
                            metric,
                            marketplaceId: c.marketplaceId,
                          })
                        }
                      >
                        <span className="amount">{formatMoney(amount)}</span>
                        <small>{share === null ? "нет выручки" : formatPercent(share)}</small>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StockSection({ stock, to }: { stock: DashboardData["stock"]; to: string }) {
  return (
    <section id="stock" aria-labelledby="stock-title">
      <div className="section-head">
        <h2 id="stock-title">Остатки на {formatDate(to)}</h2>
        <p className="hint">По закупочной цене. Откройте товар, чтобы увидеть партии.</p>
      </div>
      {stock.products.length === 0 ? (
        <p>К этой дате поступлений ещё не было.</p>
      ) : (
        <div className="stock">
          {stock.products.map((p) => (
            <details key={p.productId}>
              <summary>
                <span>{p.productName}</span>
                <span className="num">{p.quantity} шт.</span>
                <b className="num">{formatMoney(p.value)}</b>
              </summary>
              <div className="table-scroll">
                <table className="data batches">
                  <thead>
                    <tr>
                      <th scope="col">Партия от</th>
                      <th scope="col">Цена</th>
                      <th scope="col">Осталось</th>
                      <th scope="col">Стоимость</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock.batches
                      .filter((b) => b.productId === p.productId)
                      .map((b) => (
                        <tr
                          key={b.purchaseId}
                          className={b.remainingQty === 0 ? "sold-out" : undefined}
                        >
                          <th scope="row">{formatDate(b.date)}</th>
                          <td>{formatMoney(b.unitCost)}</td>
                          <td>
                            {b.remainingQty} из {b.initialQty}
                          </td>
                          <td>{formatMoney(b.remainingValue)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
          <p className="sum-line">
            <span>Всего</span>
            <span className="num">{stock.total.quantity} шт.</span>
            <b className="num">{formatMoney(stock.total.value)}</b>
          </p>
        </div>
      )}
    </section>
  );
}

const TABS = ["sales", "purchases"] as const;
const TAB_LABELS = { sales: "Продажи", purchases: "Поступления" };

function Operations({
  sales,
  purchases,
  onOpenSale,
}: {
  sales: DashboardData["sales"];
  purchases: DashboardData["purchases"];
  onOpenSale: (saleId: number) => void;
}) {
  const [tab, setTab] = useUrlChoice("tab", TABS);
  const tabList = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = tab === "sales" ? "purchases" : "sales";
    setTab(next);
    tabList.current?.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
  }

  return (
    <section aria-labelledby="operations-title">
      <h2 id="operations-title" className="visually-hidden">
        Операции за период
      </h2>
      <div
        className="tabs"
        role="tablist"
        aria-labelledby="operations-title"
        ref={tabList}
        onKeyDown={onKeyDown}
      >
        {TABS.map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            id={`tab-${option}`}
            aria-selected={tab === option}
            aria-controls="tab-panel"
            tabIndex={tab === option ? 0 : -1}
            onClick={() => setTab(option)}
          >
            {TAB_LABELS[option]}{" "}
            <span className="count">{option === "sales" ? sales.length : purchases.length}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === "sales" ? (
          <SalesTable sales={sales} onOpenSale={onOpenSale} />
        ) : (
          <PurchasesTable purchases={purchases} />
        )}
      </div>
    </section>
  );
}

function SalesTable({
  sales,
  onOpenSale,
}: {
  sales: DashboardData["sales"];
  onOpenSale: (saleId: number) => void;
}) {
  if (sales.length === 0) return <p>За этот период продаж нет.</p>;
  return (
    <table className="data stacked">
      <thead>
        <tr>
          <th scope="col">Продажа</th>
          <th scope="col">Дата</th>
          <th scope="col">Площадка</th>
          <th scope="col">Кол-во</th>
          <th scope="col">Цена</th>
          <th scope="col">Выручка</th>
          <th scope="col">Прибыль</th>
        </tr>
      </thead>
      <tbody>
        {sales.map((s) => (
          <tr key={s.saleId} className="clickable">
            <th scope="row">
              <button type="button" className="row-button" onClick={() => onOpenSale(s.saleId)}>
                {s.product.name}
              </button>
            </th>
            <td data-label="Дата">{formatDate(s.date)}</td>
            <td data-label="Площадка">{s.marketplace.name}</td>
            <td data-label="Количество">{s.quantity} шт.</td>
            <td data-label="Цена">{formatMoney(s.unitPrice)}</td>
            <td data-label="Выручка">{formatMoney(s.revenue)}</td>
            <td data-label="Прибыль">
              <b className={s.profit < 0 ? "loss" : "gain"}>{formatMoney(s.profit)}</b>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PurchasesTable({ purchases }: { purchases: DashboardData["purchases"] }) {
  if (purchases.length === 0) return <p>За этот период поступлений нет.</p>;
  return (
    <table className="data stacked">
      <thead>
        <tr>
          <th scope="col">Товар</th>
          <th scope="col">Дата</th>
          <th scope="col">Кол-во</th>
          <th scope="col">Цена закупки</th>
          <th scope="col">Сумма</th>
        </tr>
      </thead>
      <tbody>
        {purchases.map((p) => (
          <tr key={p.id}>
            <th scope="row">{p.productName}</th>
            <td data-label="Дата">{formatDate(p.date)}</td>
            <td data-label="Количество">{p.quantity} шт.</td>
            <td data-label="Цена закупки">{formatMoney(p.unitCost)}</td>
            <td data-label="Сумма">{formatMoney(p.total)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
