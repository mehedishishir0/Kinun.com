-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "isPaused" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pausedAt" TIMESTAMP(3),
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "reviewCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "suspendedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Store_status_isPaused_idx" ON "Store"("status", "isPaused");

-- CreateIndex
CREATE INDEX "Store_createdAt_idx" ON "Store"("createdAt");
