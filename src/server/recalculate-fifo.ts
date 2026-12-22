import { fifo } from "@/domain/fifo";
import type { Prisma } from "@/generated/prisma/client";
import { toIsoDate } from "@/lib/date";

/**
 * Блокирует строку товара до конца транзакции, чтобы операции с одним товаром
 * шли по очереди. Возвращает false, если товара нет.
 */
export async function lockProduct(
  tx: Prisma.TransactionClient,
  productId: number,
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM products WHERE id = ${productId} FOR UPDATE`;
  return rows.length > 0;
}

/**
 * Пересчитывает аллокации товара целиком. Вызывать внутри транзакции: если
 * товара не хватает, ошибка откатит и пересчёт, и вызвавшее его изменение.
 */
export async function recalculateFifo(
  tx: Prisma.TransactionClient,
  productId: number,
): Promise<void> {
  // Повторная блокировка в той же транзакции безвредна, а пересчёт без неё опасен.
  await lockProduct(tx, productId);

  const purchases = await tx.purchase.findMany({ where: { productId } });
  const sales = await tx.sale.findMany({ where: { listing: { productId } } });

  const { allocations } = fifo(
    purchases.map((p) => ({ ...p, date: toIsoDate(p.date) })),
    sales.map((s) => ({
      id: s.id,
      productId,
      date: toIsoDate(s.date),
      quantity: s.quantity,
    })),
  );

  await tx.fifoAllocation.deleteMany({ where: { sale: { listing: { productId } } } });
  await tx.fifoAllocation.createMany({ data: allocations });
}
