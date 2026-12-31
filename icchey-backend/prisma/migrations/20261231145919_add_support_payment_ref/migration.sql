-- AlterTable
ALTER TABLE "SupportMessage" ADD COLUMN     "subscriptionId" TEXT;

-- AlterTable
ALTER TABLE "SupportSession" ADD COLUMN     "initiatedByAdmin" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "SupportMessage_subscriptionId_idx" ON "SupportMessage"("subscriptionId");

-- AddForeignKey
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "SellerSubscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;
