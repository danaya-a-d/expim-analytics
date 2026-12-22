/** Рубли → копейки. Округление убирает погрешность float (19.99 * 100). */
export function rub(amount: number): number {
  return Math.round(amount * 100);
}

const RUBLES = /^(\d+|\d{1,3}(?:\s\d{3})+)(?:[.,](\d{1,2}))?$/;

/**
 * Ввод пользователя в рублях → копейки: «1500», «1500,50», «1500.50», «1 500,5».
 * Рубли и копейки разбираются как целые числа, без float. null — не сумма.
 */
export function parseRubles(input: string): number | null {
  const match = RUBLES.exec(input.trim());
  if (!match) return null;
  const rubles = Number(match[1].replace(/\s/g, ""));
  const kopecks = Number((match[2] ?? "").padEnd(2, "0"));
  const result = rubles * 100 + kopecks;
  return Number.isSafeInteger(result) ? result : null;
}

const NBSP = "\u00a0";

/**
 * 161000 → «1 610 ₽»; копейки видны, только если они есть. Без Intl: его пробелы
 * в Node и браузере могут различаться и ломают гидратацию.
 */
export function formatMoney(kopecks: number): string {
  const abs = Math.abs(kopecks);
  const rest = abs % 100;
  const rubles = String((abs - rest) / 100).replace(/\B(?=(\d{3})+$)/g, NBSP);
  const fraction = rest ? `,${String(rest).padStart(2, "0")}` : "";
  return `${kopecks < 0 ? "−" : ""}${rubles}${fraction}${NBSP}₽`;
}

/** 0.2333 → «23,3%» */
export function formatPercent(ratio: number): string {
  const text = Math.abs(ratio * 100).toFixed(1);
  return `${ratio < 0 && text !== "0.0" ? "−" : ""}${text.replace(".", ",")}%`;
}
