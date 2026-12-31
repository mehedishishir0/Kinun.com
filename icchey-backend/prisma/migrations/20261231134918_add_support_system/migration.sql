-- CreateEnum
CREATE TYPE "SupportSessionType" AS ENUM ('SELLER', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "SupportSessionStatus" AS ENUM ('BOT', 'PENDING', 'LIVE', 'RESOLVED');

-- CreateEnum
CREATE TYPE "SupportSenderType" AS ENUM ('USER', 'BOT', 'ADMIN', 'SYSTEM');

-- CreateTable
CREATE TABLE "SupportSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "SupportSessionType" NOT NULL,
    "status" "SupportSessionStatus" NOT NULL DEFAULT 'BOT',
    "assignedAdminId" TEXT,
    "lastMessageText" TEXT,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "senderType" "SupportSenderType" NOT NULL,
    "senderName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SupportSession_userId_status_idx" ON "SupportSession"("userId", "status");

-- CreateIndex
CREATE INDEX "SupportSession_type_status_lastMessageAt_idx" ON "SupportSession"("type", "status", "lastMessageAt");

-- CreateIndex
CREATE INDEX "SupportMessage_sessionId_createdAt_idx" ON "SupportMessage"("sessionId", "createdAt");

-- AddForeignKey
ALTER TABLE "SupportSession" ADD CONSTRAINT "SupportSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportSession" ADD CONSTRAINT "SupportSession_assignedAdminId_fkey" FOREIGN KEY ("assignedAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SupportSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
