-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "commissionRate" DOUBLE PRECISION,
ADD COLUMN     "isOfficial" BOOLEAN NOT NULL DEFAULT false;
