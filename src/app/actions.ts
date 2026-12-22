"use server";

import { refresh } from "next/cache";
import { ZodError } from "zod";
import { formatDate } from "@/lib/date";
import { parseRubles } from "@/lib/money";
import { getPrisma } from "@/server/db";
import { addPurchase, addSale, NotFoundError, SaleRejectedError } from "@/server/operations";
import { seedDatabase } from "@/server/seed-data";

export type ActionResult =
  | { ok: true; message: string; date?: string }
  | { ok: false; formError?: string; fieldErrors: Record<string, string> };

const MONEY_HINT = "Введите сумму в рублях, например 1500,50";

export async function addPurchaseAction(form: FormData): Promise<ActionResult> {
  const { values, errors } = readMoney(form, ["unitCost"]);
  const date = text(form, "date");
  return save(errors, `Поступление от ${formatDate(date)} добавлено`, date, () =>
    addPurchase(getPrisma(), {
      productId: wholeNumber(form, "productId"),
      date,
      quantity: wholeNumber(form, "quantity"),
      unitCost: values.unitCost,
    }),
  );
}

export async function addSaleAction(form: FormData): Promise<ActionResult> {
  const { values, errors } = readMoney(form, [
    "unitPrice",
    "commission",
    "logistics",
    "advertising",
  ]);
  const date = text(form, "date");
  return save(errors, `Продажа от ${formatDate(date)} добавлена`, date, () =>
    addSale(getPrisma(), {
      listingId: wholeNumber(form, "listingId"),
      date,
      quantity: wholeNumber(form, "quantity"),
      unitPrice: values.unitPrice,
      commission: values.commission,
      logistics: values.logistics,
      advertising: values.advertising,
    }),
  );
}

export async function resetDataAction(): Promise<ActionResult> {
  return save({}, "Данные из задания восстановлены", undefined, () =>
    getPrisma().$transaction((tx) => seedDatabase(tx)),
  );
}

async function save(
  moneyErrors: Record<string, string>,
  message: string,
  date: string | undefined,
  operation: () => Promise<unknown>,
): Promise<ActionResult> {
  try {
    // Нераспознанная сумма — NaN: схема её отклонит, и ошибки всех полей придут сразу.
    await operation();
  } catch (error) {
    if (error instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      return { ok: false, fieldErrors: { ...fieldErrors, ...moneyErrors } };
    }
    if (error instanceof SaleRejectedError || error instanceof NotFoundError) {
      return { ok: false, formError: error.message, fieldErrors: {} };
    }
    console.error(error);
    return {
      ok: false,
      formError: "Не удалось сохранить: ошибка на сервере. Попробуйте ещё раз.",
      fieldErrors: {},
    };
  }
  refresh();
  return { ok: true, message, date };
}

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function wholeNumber(form: FormData, name: string): number {
  const value = text(form, name);
  return /^\d+$/.test(value) ? Number(value) : NaN;
}

function readMoney<K extends string>(form: FormData, names: K[]) {
  const values = {} as Record<K, number>;
  const errors: Record<string, string> = {};
  for (const name of names) {
    const parsed = parseRubles(text(form, name));
    if (parsed === null) errors[name] = MONEY_HINT;
    values[name] = parsed ?? NaN;
  }
  return { values, errors };
}
