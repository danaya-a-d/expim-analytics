import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { fromIsoDate } from "@/lib/date";
import { rub } from "@/lib/money";
import { recalculateFifo } from "@/server/recalculate-fifo";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  await prisma.$transaction(async (tx) => {
    // Сид всегда начинает с чистой базы; RESTART IDENTITY даёт стабильные id.
    await tx.$executeRaw`
      TRUNCATE products, marketplaces, listings, purchases, sales,
               sale_expenses, fifo_allocations, returns
      RESTART IDENTITY`;

    const a = await tx.product.create({ data: { sku: "A", name: "Товар А" } });
    const b = await tx.product.create({ data: { sku: "B", name: "Товар Б" } });

    const ozon = await tx.marketplace.create({ data: { code: "OZON", name: "Ozon" } });
    const wb = await tx.marketplace.create({ data: { code: "WB", name: "Wildberries" } });

    // Идентификаторы площадок в задании не даны, эти — вымышленные.
    const ozonA = await tx.listing.create({
      data: { productId: a.id, marketplaceId: ozon.id, externalSku: "ozon-a" },
    });
    const wbA = await tx.listing.create({
      data: { productId: a.id, marketplaceId: wb.id, externalSku: "wb-a" },
    });
    const ozonB = await tx.listing.create({
      data: { productId: b.id, marketplaceId: ozon.id, externalSku: "ozon-b" },
    });

    await tx.purchase.createMany({
      data: [
        { productId: a.id, date: fromIsoDate("2026-12-01"), quantity: 1, unitCost: rub(800) },
        { productId: a.id, date: fromIsoDate("2026-12-03"), quantity: 3, unitCost: rub(1000) },
        { productId: b.id, date: fromIsoDate("2026-12-04"), quantity: 5, unitCost: rub(600) },
      ],
    });

    const sales = [
      { listing: ozonA, externalId: "seed-1", date: "2026-12-05", quantity: 2, price: 1500, commission: 300, logistics: 100, advertising: 150 },
      { listing: wbA, externalId: "seed-2", date: "2026-12-06", quantity: 1, price: 1500, commission: 150, logistics: 50, advertising: 100 },
      { listing: ozonB, externalId: "seed-3", date: "2026-12-07", quantity: 2, price: 1200, commission: 240, logistics: 120, advertising: 80 },
    ];
    for (const s of sales) {
      await tx.sale.create({
        data: {
          listingId: s.listing.id,
          externalId: s.externalId,
          date: fromIsoDate(s.date),
          quantity: s.quantity,
          unitPrice: rub(s.price),
          expenses: {
            create: [
              { type: "COMMISSION", amount: rub(s.commission) },
              { type: "LOGISTICS", amount: rub(s.logistics) },
              { type: "ADVERTISING", amount: rub(s.advertising) },
            ],
          },
        },
      });
    }

    await recalculateFifo(tx, a.id);
    await recalculateFifo(tx, b.id);
  });
}

main()
  .then(() => console.log("Сид загружен"))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
