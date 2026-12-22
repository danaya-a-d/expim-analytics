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
