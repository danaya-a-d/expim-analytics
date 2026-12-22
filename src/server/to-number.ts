/** bigint из PostgreSQL → number. Молча терять точность в деньгах нельзя. */
export function toNumber(value: bigint): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result)) {
    throw new RangeError(`Число ${value} не помещается в number без потери точности`);
  }
  return result;
}
