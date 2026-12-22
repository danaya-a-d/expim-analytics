import { fifo } from "@/domain/fifo";
import type { Prisma } from "@/generated/prisma/client";
import { toIsoDate } from "@/lib/date";

/**
 * Пересчитывает аллокации товара целиком. Вызывать внутри транзакции: если
 * товара не хватает, ошибка откатит и пересчёт, и вызвавшее его изменение.
 */
export async function recalculateFifo(
  tx: Prisma.TransactionClient,
  productId: number,
): Promise<void> {
  // Блокировка строки товара: параллельные пересчёты идут по очереди.
  await tx.$queryRaw`SELECT id FROM products WHERE id = ${productId} FOR UPDATE`;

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
