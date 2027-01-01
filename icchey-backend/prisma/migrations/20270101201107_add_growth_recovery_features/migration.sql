-- CreateEnum
CREATE TYPE "IncompleteCheckoutStatus" AS ENUM ('OPEN', 'CONTACTED', 'RECOVERED', 'DISMISSED');

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "lastReminderAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "WishlistItem" ADD COLUMN     "lastAlertPrice" DOUBLE PRECISION,
ADD COLUMN     "lastStockAlertAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "IncompleteCheckout" (
    "id" TEXT NOT NULL,
    "sessionKey" TEXT NOT NULL,
    "userId" TEXT,
    "customerName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "district" TEXT,
    "upazila" TEXT,
    "street" TEXT,
    "paymentMethod" TEXT,
    "promoCode" TEXT,
    "subtotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "items" JSONB NOT NULL DEFAULT '[]',
    "status" "IncompleteCheckoutStatus" NOT NULL DEFAULT 'OPEN',
    "adminNote" TEXT,
    "convertedGroupCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncompleteCheckout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchLog" (
    "id" TEXT NOT NULL,
    "normalizedQuery" TEXT NOT NULL,
    "displayQuery" TEXT NOT NULL,
    "resultCount" INTEGER NOT NULL DEFAULT 0,
    "searchCount" INTEGER NOT NULL DEFAULT 1,
    "zeroResultCount" INTEGER NOT NULL DEFAULT 0,
    "lastSearchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IncompleteCheckout_sessionKey_key" ON "IncompleteCheckout"("sessionKey");

-- CreateIndex
CREATE INDEX "IncompleteCheckout_status_updatedAt_idx" ON "IncompleteCheckout"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "IncompleteCheckout_userId_idx" ON "IncompleteCheckout"("userId");

-- CreateIndex
CREATE INDEX "IncompleteCheckout_phone_idx" ON "IncompleteCheckout"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "SearchLog_normalizedQuery_key" ON "SearchLog"("normalizedQuery");

-- CreateIndex
CREATE INDEX "SearchLog_searchCount_idx" ON "SearchLog"("searchCount");

-- CreateIndex
CREATE INDEX "SearchLog_zeroResultCount_lastSearchedAt_idx" ON "SearchLog"("zeroResultCount", "lastSearchedAt");

-- CreateIndex
CREATE INDEX "SearchLog_lastSearchedAt_idx" ON "SearchLog"("lastSearchedAt");

-- CreateIndex
CREATE INDEX "CartItem_updatedAt_idx" ON "CartItem"("updatedAt");

-- AddForeignKey
ALTER TABLE "IncompleteCheckout" ADD CONSTRAINT "IncompleteCheckout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
