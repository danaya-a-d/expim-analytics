import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { ProfitMetrics } from "@/domain/profit";
import { addDays, todayInMoscow } from "@/lib/date";
import { rub } from "@/lib/money";
import { createPrismaClient } from "@/server/db";
import * as operations from "@/server/operations";
import { NotFoundError, SaleRejectedError } from "@/server/operations";
import { getProfitReport } from "@/server/profit-report";
import { getOperationBounds, listPurchases, listSales } from "@/server/lists";
import { getSaleDetails } from "@/server/sale-details";
import type { AddPurchaseInput, AddSaleInput } from "@/server/schemas";
import { getStockReport } from "@/server/stock-report";
import { seedDatabase } from "@/server/seed-data";
import { getTestDatabaseUrl } from "./test-database";

const prisma = createPrismaClient(getTestDatabaseUrl());
/** Фиксированное «сегодня»: тесты не зависят от даты запуска. */
const TODAY = "2026-12-08";
const addPurchase = (db: typeof prisma, input: AddPurchaseInput) =>
  operations.addPurchase(db, input, TODAY);
const addSale = (db: typeof prisma, input: AddSaleInput) => operations.addSale(db, input, TODAY);
const ALL = { from: "2026-12-01", to: "2026-12-31" };

let productA: number;
let listing: Record<"ozonA" | "wbA" | "ozonB" | "wbB", number>;

/** Читающим тестам хватает одного сида на группу, изменяющим нужен свежий перед каждым. */
async function seed() {
  await prisma.$transaction((tx) => seedDatabase(tx));
  productA = (await prisma.product.findUniqueOrThrow({ where: { sku: "A" } })).id;
  const ids = new Map(
    (await prisma.listing.findMany()).map((l) => [l.externalSku, l.id]),
  );
  listing = {
    ozonA: ids.get("ozon-a")!,
    wbA: ids.get("wb-a")!,
    ozonB: ids.get("ozon-b")!,
    wbB: ids.get("wb-b")!,
  };
}

afterAll(() => prisma.$disconnect());

function saleInput(override: Partial<AddSaleInput>): AddSaleInput {
  return {
    listingId: listing.ozonA,
    date: "2026-12-08",
    quantity: 1,
    unitPrice: rub(1500),
    commission: rub(150),
    logistics: rub(50),
    advertising: 0,
    ...override,
  };
}

function expenses(m: ProfitMetrics): number {
  return m.commission + m.logistics + m.advertising;
}

/** Полное содержимое таблиц, которые затрагивают операции. */
async function snapshot() {
  return {
    purchases: await prisma.purchase.findMany({ orderBy: { id: "asc" } }),
    sales: await prisma.sale.findMany({ orderBy: { id: "asc" } }),
    expenses: await prisma.saleExpense.findMany({ orderBy: { id: "asc" } }),
    allocations: await prisma.fifoAllocation.findMany({ orderBy: { id: "asc" } }),
  };
}

describe("отчёт по прибыли", () => {
  beforeAll(seed);

  it("весь период: итог и разрез товар + площадка", async () => {
    const { rows, total } = await getProfitReport(prisma, ALL);

    expect(total).toEqual({
      quantity: 5,
      revenue: rub(6900),
      cost: rub(4000),
      commission: rub(690),
      logistics: rub(270),
      advertising: rub(330),
      profit: rub(1610),
      margin: expect.closeTo(0.2333, 4),
    });
    expect(expenses(total)).toBe(rub(1290));

    // Листинг wb-b без продаж в отчёт не попадает
    expect(
      rows.map((r) => [r.productName, r.marketplaceCode, r.quantity, r.revenue, r.cost, expenses(r), r.profit]),
    ).toEqual([
      ["Товар А", "OZON", 2, rub(3000), rub(1800), rub(550), rub(650)],
      ["Товар А", "WB", 1, rub(1500), rub(1000), rub(300), rub(200)],
      ["Товар Б", "OZON", 2, rub(2400), rub(1200), rub(440), rub(760)],
    ]);
  });

  it("границы периода включаются: 06.12–07.12", async () => {
    const { total } = await getProfitReport(prisma, { from: "2026-12-06", to: "2026-12-07" });

    expect(total).toMatchObject({ revenue: rub(3900), cost: rub(2200), profit: rub(960) });
    expect(expenses(total)).toBe(rub(740));
  });

  it("период без продаж: нули и маржа null", async () => {
    const { rows, total } = await getProfitReport(prisma, { from: "2026-11-01", to: "2026-11-30" });

    expect(rows).toEqual([]);
    expect(total).toMatchObject({ quantity: 0, revenue: 0, profit: 0, margin: null });
  });

  it("отклоняет период, у которого начало позже конца", async () => {
    await expect(
      getProfitReport(prisma, { from: "2026-12-07", to: "2026-12-06" }),
    ).rejects.toBeInstanceOf(ZodError);
  });
});

describe("отчёт по прибыли после новых операций", () => {
  beforeEach(seed);

  it("продажа с нулевой ценой: убыток и маржа null", async () => {
    await addSale(prisma, saleInput({ listingId: listing.wbB, unitPrice: 0 }));

    const { rows } = await getProfitReport(prisma, ALL);

    expect(rows.find((r) => r.productName === "Товар Б" && r.marketplaceCode === "WB")).toMatchObject({
      revenue: 0,
      profit: -rub(800),
      margin: null,
    });
  });

  it("суммы больше int4 считаются без переполнения", async () => {
    await addPurchase(prisma, { productId: productA, date: "2026-12-08", quantity: 1000, unitCost: rub(50_000) });
    await addSale(prisma, saleInput({ quantity: 1000, unitPrice: rub(100_000) }));

    const { total } = await getProfitReport(prisma, { from: "2026-12-08", to: "2026-12-08" });

    expect(total.revenue).toBe(rub(100_000_000));
  });
});

describe("остатки", () => {
  beforeAll(seed);

  it("на конец периода: 2800 ₽", async () => {
    const stock = await getStockReport(prisma, ALL.to);

    expect(stock.total).toEqual({ quantity: 4, value: rub(2800) });
    expect(stock.products.map((p) => [p.productName, p.quantity, p.value])).toEqual([
      ["Товар А", 1, rub(1000)],
      ["Товар Б", 3, rub(1800)],
    ]);
    expect(stock.batches.map((b) => [b.date, b.initialQty, b.remainingQty, b.remainingValue])).toEqual([
      ["2026-12-01", 1, 0, 0],
      ["2026-12-03", 3, 1, rub(1000)],
      ["2026-12-04", 5, 3, rub(1800)],
    ]);
  });

  it("на 05.12: более поздние продажи не уменьшают остаток, 5000 ₽", async () => {
    expect((await getStockReport(prisma, "2026-12-05")).total).toEqual({ quantity: 7, value: rub(5000) });
  });

  it("на 02.12: более поздние поступления не учитываются", async () => {
    expect((await getStockReport(prisma, "2026-12-02")).total).toEqual({ quantity: 1, value: rub(800) });
  });
});

describe("детализация продажи", () => {
  beforeAll(seed);

  it("показывает партии, расходы и прибыль", async () => {
    const sale = await prisma.sale.findFirstOrThrow({ where: { listingId: listing.ozonA } });

    expect(await getSaleDetails(prisma, sale.id)).toMatchObject({
      date: "2026-12-05",
      product: { name: "Товар А" },
      marketplace: { code: "OZON" },
      revenue: rub(3000),
      batches: [
        { purchaseDate: "2026-12-01", quantity: 1, unitCost: rub(800), cost: rub(800) },
        { purchaseDate: "2026-12-03", quantity: 1, unitCost: rub(1000), cost: rub(1000) },
      ],
      cost: rub(1800),
      expenses: [
        { type: "COMMISSION", amount: rub(300) },
        { type: "LOGISTICS", amount: rub(100) },
        { type: "ADVERTISING", amount: rub(150) },
      ],
      expensesTotal: rub(550),
      profit: rub(650),
    });
  });

  it("возвращает null для несуществующей продажи", async () => {
    expect(await getSaleDetails(prisma, 999_999)).toBeNull();
  });
});

describe("списки операций", () => {
  beforeAll(seed);

  it("продажи за период включительно, новые сверху, с расчётом прибыли", async () => {
    const sales = await listSales(prisma, { from: "2026-12-05", to: "2026-12-06" });

    expect(sales.map((s) => [s.date, s.marketplace.code, s.revenue, s.cost, s.expensesTotal, s.profit])).toEqual([
      ["2026-12-06", "WB", rub(1500), rub(1000), rub(300), rub(200)],
      ["2026-12-05", "OZON", rub(3000), rub(1800), rub(550), rub(650)],
    ]);
  });

  it("поступления за период включительно, новые сверху", async () => {
    const purchases = await listPurchases(prisma, { from: "2026-12-03", to: "2026-12-04" });

    expect(purchases.map((p) => [p.date, p.productName, p.quantity, p.unitCost, p.total])).toEqual([
      ["2026-12-04", "Товар Б", 5, rub(600), rub(3000)],
      ["2026-12-03", "Товар А", 3, rub(1000), rub(3000)],
    ]);
  });

  it("границы: первая и последняя операция", async () => {
    expect(await getOperationBounds(prisma)).toEqual({ from: "2026-12-01", to: "2026-12-07" });
  });
});

describe("операции", () => {
  beforeEach(seed);

  it("поступление задним числом пересчитывает прибыль и остатки", async () => {
    await addPurchase(prisma, { productId: productA, date: "2026-12-02", quantity: 1, unitCost: rub(500) });

    expect((await getProfitReport(prisma, ALL)).total.profit).toBe(rub(2110));
    expect((await getStockReport(prisma, ALL.to)).total.value).toBe(rub(3800));
  });

  it("продажа сохраняется с тремя видами расходов и списывает остаток", async () => {
    const { id } = await addSale(prisma, saleInput({ advertising: rub(20) }));

    expect(await getSaleDetails(prisma, id)).toMatchObject({
      revenue: rub(1500),
      cost: rub(1000),
      expensesTotal: rub(220),
      profit: rub(280),
    });
    expect((await getStockReport(prisma, ALL.to)).total.value).toBe(rub(1800));
  });

  it("отклонённая продажа не оставляет следов в базе", async () => {
    const before = await snapshot();

    const error = await addSale(prisma, saleInput({ quantity: 2 })).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SaleRejectedError);
    expect(error).toMatchObject({
      code: "INSUFFICIENT_STOCK",
      message: "Недостаточно товара «Товар А» на 08.12.2026: нужно 2 шт., доступно 1 шт.",
    });
    expect(await snapshot()).toEqual(before);
  });

  it("продажа задним числом не может отнять товар у более поздней", async () => {
    const before = await snapshot();

    // На 04.12 есть 4 шт., но тогда их не хватит продаже от 05.12
    await expect(addSale(prisma, saleInput({ date: "2026-12-04", quantity: 3 }))).rejects.toThrow(
      "Нельзя добавить продажу от 04.12.2026: товара «Товар А» не хватит " +
        "для уже проведённой продажи от 05.12.2026 (нужно 2 шт., доступно 1 шт.)",
    );
    expect(await snapshot()).toEqual(before);
  });

  it("из двух одновременных продаж последней штуки проходит одна", async () => {
    const results = await Promise.allSettled([
      addSale(prisma, saleInput({})),
      addSale(prisma, saleInput({ listingId: listing.wbA })),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const rejected = results.find((r) => r.status === "rejected");
    expect(rejected?.reason).toBeInstanceOf(SaleRejectedError);
    expect(await prisma.sale.count()).toBe(4);
  });

  it("отклоняет некорректный ввод и неизвестные id", async () => {
    const before = await snapshot();

    await expect(addSale(prisma, saleInput({ quantity: 0 }))).rejects.toBeInstanceOf(ZodError);
    await expect(addSale(prisma, saleInput({ date: "2026-02-30" }))).rejects.toBeInstanceOf(ZodError);
    await expect(addSale(prisma, saleInput({ commission: 10.5 }))).rejects.toBeInstanceOf(ZodError);
    await expect(addSale(prisma, saleInput({ listingId: 999_999 }))).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      addPurchase(prisma, { productId: 999_999, date: "2026-12-02", quantity: 1, unitCost: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(await snapshot()).toEqual(before);
  });

  it("дата позже сегодняшней отклоняется с ошибкой у поля, сегодняшняя проходит", async () => {
    const before = await snapshot();
    const future = { issues: [{ path: ["date"], message: "Дата не может быть позже сегодняшней" }] };

    await expect(addSale(prisma, saleInput({ date: "2026-12-09" }))).rejects.toMatchObject(future);
    await expect(
      addPurchase(prisma, { productId: productA, date: "2026-12-09", quantity: 1, unitCost: rub(900) }),
    ).rejects.toMatchObject(future);
    expect(await snapshot()).toEqual(before);

    await addPurchase(prisma, { productId: productA, date: TODAY, quantity: 1, unitCost: rub(900) });
    await addSale(prisma, saleInput({ date: TODAY }));
    expect(await prisma.sale.count()).toBe(4);
  });

  it("без явной даты «сегодня» берётся по Москве", async () => {
    const tomorrow = addDays(todayInMoscow(), 1);

    await expect(operations.addSale(prisma, saleInput({ date: tomorrow }))).rejects.toBeInstanceOf(ZodError);
  });
});
