-- CreateEnum
CREATE TYPE "BannerStatus" AS ENUM ('LIVE', 'PAUSED');

-- CreateEnum
CREATE TYPE "SubscriptionTierTone" AS ENUM ('neutral', 'primary', 'accent');

-- CreateEnum
CREATE TYPE "SellerSubscriptionStatus" AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SellerHeroAdStatus" AS ENUM ('PENDING', 'LIVE', 'PAUSED', 'REJECTED');

-- CreateTable
CREATE TABLE "HeroBanner" (
    "id" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "publicId" TEXT,
    "targetUrl" TEXT NOT NULL,
    "altText" TEXT,
    "status" "BannerStatus" NOT NULL DEFAULT 'LIVE',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HeroBanner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionPlan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tierLabel" TEXT NOT NULL DEFAULT 'Standard',
    "tierTone" "SubscriptionTierTone" NOT NULL DEFAULT 'neutral',
    "dailyAds" INTEGER NOT NULL DEFAULT 1,
    "dailyRate" DOUBLE PRECISION NOT NULL,
    "features" JSONB NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerSubscription" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "planName" TEXT NOT NULL,
    "dailyAds" INTEGER NOT NULL,
    "dailyRate" DOUBLE PRECISION NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "status" "SellerSubscriptionStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" TEXT NOT NULL DEFAULT 'bKash',
    "invoiceNumber" TEXT NOT NULL,
    "bkashPaymentId" TEXT,
    "bkashTrxId" TEXT,
    "payerMsisdn" TEXT,
    "bkashRawStatus" TEXT,
    "refundTrxId" TEXT,
    "refundedAmount" DOUBLE PRECISION,
    "refundReason" TEXT,
    "refundedAt" TIMESTAMP(3),
    "startAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerHeroAd" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "publicId" TEXT,
    "targetUrl" TEXT NOT NULL,
    "status" "SellerHeroAdStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "preferredStartDate" TIMESTAMP(3),
    "startsAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerHeroAd_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HeroBanner_status_sortOrder_idx" ON "HeroBanner"("status", "sortOrder");

-- CreateIndex
CREATE INDEX "SubscriptionPlan_isActive_sortOrder_idx" ON "SubscriptionPlan"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "SellerSubscription_invoiceNumber_key" ON "SellerSubscription"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SellerSubscription_bkashPaymentId_key" ON "SellerSubscription"("bkashPaymentId");

-- CreateIndex
CREATE INDEX "SellerSubscription_storeId_status_idx" ON "SellerSubscription"("storeId", "status");

-- CreateIndex
CREATE INDEX "SellerSubscription_status_expiresAt_idx" ON "SellerSubscription"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "SellerSubscription_createdAt_idx" ON "SellerSubscription"("createdAt");

-- CreateIndex
CREATE INDEX "SellerHeroAd_storeId_createdAt_idx" ON "SellerHeroAd"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "SellerHeroAd_subscriptionId_status_idx" ON "SellerHeroAd"("subscriptionId", "status");

-- CreateIndex
CREATE INDEX "SellerHeroAd_status_startsAt_expiresAt_idx" ON "SellerHeroAd"("status", "startsAt", "expiresAt");

-- AddForeignKey
ALTER TABLE "SellerSubscription" ADD CONSTRAINT "SellerSubscription_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerSubscription" ADD CONSTRAINT "SellerSubscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerHeroAd" ADD CONSTRAINT "SellerHeroAd_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerHeroAd" ADD CONSTRAINT "SellerHeroAd_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "SellerSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
