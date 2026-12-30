-- CreateEnum
CREATE TYPE "FlashDealStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "FlashCampaign" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "minDiscountPercent" INTEGER NOT NULL DEFAULT 10,
    "minStock" INTEGER NOT NULL DEFAULT 1,
    "maxSlots" INTEGER NOT NULL DEFAULT 12,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FlashCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlashDealItem" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "flashPrice" DOUBLE PRECISION NOT NULL,
    "flashStock" INTEGER,
    "soldCount" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "FlashDealStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "submittedByAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FlashDealItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FlashCampaign_isActive_startAt_endAt_idx" ON "FlashCampaign"("isActive", "startAt", "endAt");

-- CreateIndex
CREATE INDEX "FlashCampaign_createdAt_idx" ON "FlashCampaign"("createdAt");

-- CreateIndex
CREATE INDEX "FlashDealItem_campaignId_status_sortOrder_idx" ON "FlashDealItem"("campaignId", "status", "sortOrder");

-- CreateIndex
CREATE INDEX "FlashDealItem_storeId_status_idx" ON "FlashDealItem"("storeId", "status");

-- CreateIndex
CREATE INDEX "FlashDealItem_productId_idx" ON "FlashDealItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "FlashDealItem_campaignId_productId_key" ON "FlashDealItem"("campaignId", "productId");

-- AddForeignKey
ALTER TABLE "FlashDealItem" ADD CONSTRAINT "FlashDealItem_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "FlashCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlashDealItem" ADD CONSTRAINT "FlashDealItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlashDealItem" ADD CONSTRAINT "FlashDealItem_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
