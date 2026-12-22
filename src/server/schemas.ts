import { z } from "zod";

/** Верхняя граница колонок Int в PostgreSQL. */
const INT_MAX = 2_147_483_647;

const id = (message: string) => z.int(message).positive(message).max(INT_MAX, message);
const quantity = z
  .int("Количество должно быть целым числом")
  .positive("Количество должно быть больше нуля")
  .max(INT_MAX, "Слишком большое количество");
const kopecks = z
  .int("Сумма должна быть целым числом копеек")
  .nonnegative("Сумма не может быть отрицательной")
  .max(INT_MAX, "Слишком большая сумма");

export const isoDateSchema = z.iso.date("Укажите дату");

export const periodSchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .refine((p) => p.from <= p.to, {
    message: "Начало периода позже его конца",
    path: ["from"],
  });

export const addPurchaseSchema = z.object({
  productId: id("Выберите товар"),
  date: isoDateSchema,
  quantity,
  unitCost: kopecks,
});

export const addSaleSchema = z.object({
  listingId: id("Выберите товар и площадку"),
  date: isoDateSchema,
  quantity,
  unitPrice: kopecks,
  commission: kopecks,
  logistics: kopecks,
  advertising: kopecks,
});

export type Period = z.infer<typeof periodSchema>;
export type AddPurchaseInput = z.infer<typeof addPurchaseSchema>;
export type AddSaleInput = z.infer<typeof addSaleSchema>;
