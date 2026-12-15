-- Guarded auto-apply: additive only. Existing keys stay manual (autoApply=false)
-- until OWNER/BENDAHARA enables them in the dashboard.
ALTER TABLE "scan_api_keys" ADD COLUMN "autoApply" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "vault_scans" ADD COLUMN "autoApplied" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "vault_scans" ADD COLUMN "autoApplyBlockedReasons" JSONB;
