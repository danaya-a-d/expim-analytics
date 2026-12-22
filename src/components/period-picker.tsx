"use client";

import Form from "next/form";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatDate } from "@/lib/date";
import type { PeriodKind, ResolvedPeriod } from "@/lib/period";

const PRESETS: { kind: PeriodKind; label: string }[] = [
  { kind: "all", label: "Весь период" },
  { kind: "month", label: "Этот месяц" },
  { kind: "week", label: "7 дней" },
];

export function PeriodPicker({ period }: { period: ResolvedPeriod }) {
  const searchParams = useSearchParams();
  // Разрез и вкладка при смене периода сохраняются.
  const kept = ["view", "tab"].flatMap((name) => {
    const value = searchParams.get(name);
    return value ? [[name, value]] : [];
  });

  function href(kind: PeriodKind) {
    const params = new URLSearchParams(kept);
    if (kind !== "all") params.set("period", kind);
    const query = params.toString();
    return query ? `/?${query}` : "/";
  }

  return (
    <section className="period" aria-label="Период">
      <nav className="segmented" aria-label="Готовые периоды">
        {PRESETS.map(({ kind, label }) => (
          <Link
            key={kind}
            href={href(kind)}
            scroll={false}
            aria-current={period.kind === kind && !period.error ? "true" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <Form
        action="/"
        scroll={false}
        className="period-dates"
        // Новый период с сервера должен попасть в поля
        key={`${period.from}/${period.to}`}
      >
        <input type="hidden" name="period" value="custom" />
        {kept.map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <label>
          с <input type="date" name="from" defaultValue={period.from} required />
        </label>
        <label>
          по <input type="date" name="to" defaultValue={period.to} required />
        </label>
        <button type="submit" className="button">
          Показать
        </button>
      </Form>
      {period.error ? (
        <p className="field-error" role="alert">
          {period.error}
        </p>
      ) : (
        <p className="visually-hidden" role="status">
          Показан период с {formatDate(period.from)} по {formatDate(period.to)}
        </p>
      )}
    </section>
  );
}
