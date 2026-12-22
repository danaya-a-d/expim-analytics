import { InsufficientStockError } from "@/domain/errors";
import type { PrismaClient } from "@/generated/prisma/client";
import { formatDate, fromIsoDate, todayInMoscow } from "@/lib/date";
import { lockProduct, recalculateFifo } from "./recalculate-fifo";
import {
  addPurchaseSchema,
  addSaleSchema,
  type AddPurchaseInput,
  type AddSaleInput,
} from "./schemas";

/** Товар или листинг из запроса не существует. */
export class NotFoundError extends Error {
  readonly code = "NOT_FOUND";
  override readonly name = "NotFoundError";
}

/** Продажа отклонена из-за нехватки товара. Текст можно показывать пользователю. */
export class SaleRejectedError extends Error {
  readonly code = "INSUFFICIENT_STOCK";
  override readonly name = "SaleRejectedError";
  declare readonly cause: InsufficientStockError;

  constructor(message: string, cause: InsufficientStockError) {
    super(message, { cause });
  }
}

/** Некорректный ввод приводит к ZodError до обращения к базе. */
export async function addPurchase(
  prisma: PrismaClient,
  input: AddPurchaseInput,
  today = todayInMoscow(),
): Promise<{ id: number }> {
  const { productId, date, quantity, unitCost } = addPurchaseSchema(today).parse(input);

  return prisma.$transaction(async (tx) => {
    if (!(await lockProduct(tx, productId))) {
      throw new NotFoundError(`Товар ${productId} не найден`);
    }
    const { id } = await tx.purchase.create({
      data: { productId, date: fromIsoDate(date), quantity, unitCost },
    });
    await recalculateFifo(tx, productId);
    return { id };
  });
}

/**
 * Некорректный ввод приводит к ZodError до обращения к базе.
 * @throws {SaleRejectedError} если товара не хватает; транзакция откатывается целиком
 */
export async function addSale(
  prisma: PrismaClient,
  input: AddSaleInput,
  today = todayInMoscow(),
): Promise<{ id: number }> {
  const sale = addSaleSchema(today).parse(input);

  return prisma.$transaction(async (tx) => {
    const listing = await tx.listing.findUnique({
      where: { id: sale.listingId },
      include: { product: true },
    });
    if (!listing) throw new NotFoundError(`Листинг ${sale.listingId} не найден`);

    await lockProduct(tx, listing.productId);
    const { id } = await tx.sale.create({
      data: {
        listingId: sale.listingId,
        date: fromIsoDate(sale.date),
        quantity: sale.quantity,
        unitPrice: sale.unitPrice,
        expenses: {
          create: [
            { type: "COMMISSION", amount: sale.commission },
            { type: "LOGISTICS", amount: sale.logistics },
            { type: "ADVERTISING", amount: sale.advertising },
          ],
        },
      },
    });

    try {
      await recalculateFifo(tx, listing.productId);
    } catch (error) {
      if (!(error instanceof InsufficientStockError)) throw error;
      const { name } = listing.product;
      const numbers = `нужно ${error.requested} шт., доступно ${error.available} шт.`;
      // Продажа задним числом может пройти сама, но отнять товар у более поздней.
      const message =
        error.saleId === id
          ? `Недостаточно товара «${name}» на ${formatDate(error.saleDate)}: ${numbers}`
          : `Нельзя добавить продажу от ${formatDate(sale.date)}: товара «${name}» не хватит ` +
            `для уже проведённой продажи от ${formatDate(error.saleDate)} (${numbers})`;
      throw new SaleRejectedError(message, error);
    }
    return { id };
  });
}
