-- MoonLoader vault scan ingest: additive only.
-- API keys are stored hashed; scans land PENDING and only change stock
-- after OWNER/BENDAHARA review/apply in the dashboard.
CREATE TYPE "VaultScanStatus" AS ENUM ('PENDING', 'APPLIED', 'REJECTED');

CREATE TABLE "scan_api_keys" (
    "id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "scan_api_keys_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "scan_api_keys_keyHash_key" ON "scan_api_keys"("keyHash");
CREATE INDEX "scan_api_keys_revokedAt_idx" ON "scan_api_keys"("revokedAt");
ALTER TABLE "scan_api_keys" ADD CONSTRAINT "scan_api_keys_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "vault_scans" (
    "id" UUID NOT NULL,
    "clientScanId" TEXT,
    "payloadHash" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'moonloader',
    "scannerName" TEXT NOT NULL,
    "status" "VaultScanStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "summary" JSONB NOT NULL,
    "apiKeyId" UUID,
    "appliedById" UUID,
    "appliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "vault_scans_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "vault_scans_clientScanId_key" ON "vault_scans"("clientScanId");
CREATE INDEX "vault_scans_status_createdAt_idx" ON "vault_scans"("status", "createdAt" DESC);
CREATE INDEX "vault_scans_payloadHash_createdAt_idx" ON "vault_scans"("payloadHash", "createdAt" DESC);
ALTER TABLE "vault_scans" ADD CONSTRAINT "vault_scans_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "scan_api_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "vault_scans" ADD CONSTRAINT "vault_scans_appliedById_fkey" FOREIGN KEY ("appliedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "vault_log_entries" (
    "id" UUID NOT NULL,
    "dedupeHash" TEXT NOT NULL,
    "occurredAt" TEXT NOT NULL,
    "memberName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "category" TEXT,
    "detail" TEXT NOT NULL,
    "scanId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vault_log_entries_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "vault_log_entries_dedupeHash_key" ON "vault_log_entries"("dedupeHash");
CREATE INDEX "vault_log_entries_occurredAt_idx" ON "vault_log_entries"("occurredAt" DESC);
ALTER TABLE "vault_log_entries" ADD CONSTRAINT "vault_log_entries_scanId_fkey" FOREIGN KEY ("scanId") REFERENCES "vault_scans"("id") ON DELETE SET NULL ON UPDATE CASCADE;
