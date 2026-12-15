-- Portfolio guestbook/shoutout with owner moderation. Additive.
CREATE TYPE "GuestbookStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TABLE "portfolio_guestbook" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "GuestbookStatus" NOT NULL DEFAULT 'PENDING',
    "ipHash" TEXT,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "portfolio_guestbook_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "portfolio_guestbook_status_createdAt_idx" ON "portfolio_guestbook"("status", "createdAt" DESC);
ALTER TABLE "portfolio_guestbook" ADD CONSTRAINT "portfolio_guestbook_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
