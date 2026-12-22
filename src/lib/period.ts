import { addDays, fromIsoDate, type IsoDate } from "./date";

export type PeriodKind = "all" | "month" | "week" | "custom";

export interface ResolvedPeriod {
  kind: PeriodKind;
  from: IsoDate;
  to: IsoDate;
  /** Даты из URL не подошли, показан весь период */
  error?: string;
}

export interface PeriodParams {
  period?: string | string[];
  from?: string | string[];
  to?: string | string[];
}

/**
 * Период из параметров URL. `bounds` — даты первой и последней операции,
 * null, если операций ещё нет.
 */
export function resolvePeriod(
  params: PeriodParams,
  bounds: { from: IsoDate; to: IsoDate } | null,
  today: IsoDate,
): ResolvedPeriod {
  const all: ResolvedPeriod = { kind: "all", ...(bounds ?? { from: today, to: today }) };

  switch (params.period) {
    case "month":
      return { kind: "month", from: `${today.slice(0, 7)}-01`, to: today };
    case "week":
      return { kind: "week", from: addDays(today, -6), to: today };
    case "custom": {
      const { from, to } = params;
      if (!isDate(from) || !isDate(to)) {
        return { ...all, error: "Укажите обе даты. Пока показан весь период." };
      }
      if (from > to) {
        return { ...all, error: "Начало периода позже конца. Пока показан весь период." };
      }
      return { kind: "custom", from, to };
    }
    default:
      return all;
  }
}

function isDate(value: string | string[] | undefined): value is IsoDate {
  if (typeof value !== "string") return false;
  try {
    fromIsoDate(value);
    return true;
  } catch {
    return false;
  }
}
