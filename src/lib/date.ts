/** Календарная дата 'YYYY-MM-DD' без времени и часового пояса. */
export type IsoDate = string;

/**
 * Единственное место конвертации Date <-> 'YYYY-MM-DD'. Только UTC:
 * Prisma отдаёт колонки @db.Date как полночь UTC, и локальные методы Date
 * сдвигали бы день в часовых поясах западнее Гринвича.
 */
export function toIsoDate(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

export function fromIsoDate(value: IsoDate): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  // Сверка с исходной строкой отсекает и неверный формат, и 2026-02-30.
  if (Number.isNaN(date.getTime()) || toIsoDate(date) !== value) {
    throw new RangeError(`Некорректная дата: "${value}", ожидается YYYY-MM-DD`);
  }
  return date;
}

export function addDays(value: IsoDate, days: number): IsoDate {
  const date = fromIsoDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

/** Сегодня по Москве: UTC+3 круглый год, перехода на летнее время нет. */
export function todayInMoscow(now: Date = new Date()): IsoDate {
  return toIsoDate(new Date(now.getTime() + 3 * 60 * 60 * 1000));
}

/** '2026-12-05' → '05.12.2026' */
export function formatDate(value: IsoDate): string {
  return value.split("-").reverse().join(".");
}
