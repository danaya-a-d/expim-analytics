import { formatMoney, formatPercent } from "@/lib/money";
import { groupProfit, shareOf, totalExpenses, type ProfitReportRow } from "./profit";

export type ExpenseKind = "commission" | "logistics" | "advertising";

export const EXPENSE_LABELS: Record<ExpenseKind, string> = {
  commission: "Комиссия",
  logistics: "Логистика",
  advertising: "Реклама",
};

export const EXPENSE_KINDS = Object.keys(EXPENSE_LABELS) as ExpenseKind[];

/** «Больше всего уходит на …» */
const ACCUSATIVE: Record<ExpenseKind, string> = {
  commission: "комиссию",
  logistics: "логистику",
  advertising: "рекламу",
};

/** Выводы о расходах по строкам отчёта. Пустой список, если продаж не было. */
export function describeExpenses(rows: readonly ProfitReportRow[]): string[] {
  if (rows.length === 0) return [];
  const marketplaces = groupProfit(rows, "marketplace").map((m) => ({
    label: m.label,
    revenue: m.revenue,
    expenses: totalExpenses(m),
  }));
  if (marketplaces.every((m) => m.expenses === 0)) return ["Расходов за этот период нет."];

  return [describeKinds(rows), ...describeMarketplaces(marketplaces)];
}

function describeKinds(rows: readonly ProfitReportRow[]): string {
  const sum = (field: ExpenseKind | "revenue") => rows.reduce((acc, r) => acc + r[field], 0);
  const amounts = EXPENSE_KINDS.map((kind) => ({ kind, amount: sum(kind) }));
  const max = Math.max(...amounts.map((a) => a.amount));
  const top = amounts.filter((a) => a.amount === max);

  const each = top.length > 1 ? "по " : "";
  const share = shareOf(max, sum("revenue"));
  const shareText =
    share === null
      ? ". Выручки за период не было, долю посчитать нельзя."
      : `, ${each}${formatPercent(share)} выручки.`;
  return `Больше всего уходит на ${joinNames(top.map((t) => ACCUSATIVE[t.kind]))}: ${each}${formatMoney(max)}${shareText}`;
}

interface MarketplaceExpenses {
  label: string;
  revenue: number;
  expenses: number;
}

function describeMarketplaces(marketplaces: MarketplaceExpenses[]): string[] {
  const sentences: string[] = [];
  const comparable = marketplaces.filter((m) => m.revenue > 0).sort(compareByShare);

  if (comparable.length > 0) {
    const top = comparable.filter((m) => compareByShare(m, comparable[0]) === 0);
    const names = joinNames(top.map((m) => m.label).sort());
    const share = formatPercent(top[0].expenses / top[0].revenue);
    if (comparable.length === 1) {
      sentences.push(`Доля расходов ${names}: ${share} выручки, сравнить её не с чем.`);
    } else if (top.length === comparable.length) {
      sentences.push(`Доля расходов ${names} одинаковая: ${share} выручки.`);
    } else {
      sentences.push(`Самая высокая доля расходов у ${names}: ${share} выручки площадки.`);
    }

    // Без выручки доли нет, но промолчать о таких расходах нельзя.
    for (const m of marketplaces) {
      if (m.revenue === 0 && m.expenses > 0) {
        sentences.push(`У ${m.label} расходы ${formatMoney(m.expenses)} без выручки.`);
      }
    }
  }
  return sentences;
}

/** По убыванию доли расходов. Перекрёстное умножение: у float равные доли могут разойтись. */
function compareByShare(a: MarketplaceExpenses, b: MarketplaceExpenses): number {
  const left = BigInt(a.expenses) * BigInt(b.revenue);
  const right = BigInt(b.expenses) * BigInt(a.revenue);
  return left === right ? 0 : left > right ? -1 : 1;
}

function joinNames(names: string[]): string {
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} и ${names.at(-1)}`;
}
