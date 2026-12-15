-- Privacy-conscious portfolio analytics: hashed IP/session only,
-- no raw identifiers, no member code values. Additive.
CREATE TABLE "portfolio_events" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "sessionHash" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "device" TEXT NOT NULL,
    "browser" TEXT NOT NULL,
    "os" TEXT NOT NULL,
    "referrer" TEXT NOT NULL DEFAULT 'Langsung',
    "language" TEXT NOT NULL DEFAULT '-',
    "screenBucket" TEXT NOT NULL DEFAULT 'Tidak diketahui',
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "portfolio_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "portfolio_events_createdAt_idx" ON "portfolio_events"("createdAt");
CREATE INDEX "portfolio_events_type_createdAt_idx" ON "portfolio_events"("type", "createdAt");
CREATE INDEX "portfolio_events_sessionHash_createdAt_idx" ON "portfolio_events"("sessionHash", "createdAt");
