-- CreateEnum
CREATE TYPE "MarketplaceCode" AS ENUM ('OZON', 'WB');

-- CreateEnum
CREATE TYPE "ExpenseType" AS ENUM ('COMMISSION', 'LOGISTICS', 'ADVERTISING');

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketplaces" (
    "id" SERIAL NOT NULL,
    "code" "MarketplaceCode" NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "marketplaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listings" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "marketplaceId" INTEGER NOT NULL,
    "externalSku" TEXT NOT NULL,

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCost" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" SERIAL NOT NULL,
    "listingId" INTEGER NOT NULL,
    "externalId" TEXT,
    "date" DATE NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_expenses" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "type" "ExpenseType" NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "sale_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fifo_allocations" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "purchaseId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCost" INTEGER NOT NULL,

    CONSTRAINT "fifo_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "returns" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "externalId" TEXT,
    "date" DATE NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refundAmount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "returns_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "marketplaces_code_key" ON "marketplaces"("code");

-- CreateIndex
CREATE INDEX "listings_productId_idx" ON "listings"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "listings_marketplaceId_externalSku_key" ON "listings"("marketplaceId", "externalSku");

-- CreateIndex
CREATE INDEX "purchases_productId_date_idx" ON "purchases"("productId", "date");

-- CreateIndex
CREATE INDEX "sales_date_idx" ON "sales"("date");

-- CreateIndex
CREATE UNIQUE INDEX "sales_listingId_externalId_key" ON "sales"("listingId", "externalId");

-- CreateIndex
CREATE INDEX "sale_expenses_saleId_idx" ON "sale_expenses"("saleId");

-- CreateIndex
CREATE INDEX "fifo_allocations_purchaseId_idx" ON "fifo_allocations"("purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "fifo_allocations_saleId_purchaseId_key" ON "fifo_allocations"("saleId", "purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "returns_saleId_externalId_key" ON "returns"("saleId", "externalId");

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_marketplaceId_fkey" FOREIGN KEY ("marketplaceId") REFERENCES "marketplaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_expenses" ADD CONSTRAINT "sale_expenses_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fifo_allocations" ADD CONSTRAINT "fifo_allocations_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fifo_allocations" ADD CONSTRAINT "fifo_allocations_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "purchases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "returns" ADD CONSTRAINT "returns_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
