/** Рубли → копейки. Округление убирает погрешность float (19.99 * 100). */
export function rub(amount: number): number {
  return Math.round(amount * 100);
}
