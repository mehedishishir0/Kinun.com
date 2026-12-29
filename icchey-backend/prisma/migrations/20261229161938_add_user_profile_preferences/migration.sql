-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarPublicId" TEXT,
ADD COLUMN     "avatarUrl" TEXT,
ADD COLUMN     "orderAlerts" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "promoEmails" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "smsAlerts" BOOLEAN NOT NULL DEFAULT true;
