-- Overpayment carryover credit: excess over weekly quota auto-applies to
-- the next period(s). Additive, plus xp_transactions.createdById becomes
-- nullable so system auto-lunas can grant XP without a human actor.
ALTER TABLE "contributions" ADD COLUMN "creditApplied" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "contributions" ADD COLUMN "creditEarned" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "contributions" ADD COLUMN "previouslyCreditedQuantity" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "xp_transactions" ALTER COLUMN "createdById" DROP NOT NULL;

CREATE TYPE "CreditTxType" AS ENUM ('EARNED_OVERPAYMENT', 'APPLIED_TO_PERIOD', 'REFUNDED', 'REVERSAL_CLAWBACK');

CREATE TABLE "member_credits" (
    "id" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "method" "ContributionMethod" NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "member_credits_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "member_credits_memberId_method_key" ON "member_credits"("memberId", "method");
CREATE INDEX "member_credits_memberId_idx" ON "member_credits"("memberId");

CREATE TABLE "contribution_credit_transactions" (
    "id" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "method" "ContributionMethod" NOT NULL,
    "txType" "CreditTxType" NOT NULL,
    "delta" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "sourceContributionId" UUID,
    "appliedPeriodId" UUID,
    "idempotencyKey" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "contribution_credit_transactions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "contribution_credit_transactions_idempotencyKey_key" ON "contribution_credit_transactions"("idempotencyKey");
CREATE INDEX "contribution_credit_transactions_memberId_createdAt_idx" ON "contribution_credit_transactions"("memberId", "createdAt" DESC);
CREATE INDEX "contribution_credit_transactions_appliedPeriodId_idx" ON "contribution_credit_transactions"("appliedPeriodId");

ALTER TABLE "member_credits" ADD CONSTRAINT "member_credits_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contribution_credit_transactions" ADD CONSTRAINT "contribution_credit_transactions_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contribution_credit_transactions" ADD CONSTRAINT "contribution_credit_transactions_sourceContributionId_fkey" FOREIGN KEY ("sourceContributionId") REFERENCES "contributions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "contribution_credit_transactions" ADD CONSTRAINT "contribution_credit_transactions_appliedPeriodId_fkey" FOREIGN KEY ("appliedPeriodId") REFERENCES "contribution_periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Quota correction (2026-12-15): Material quota is 500, not 200-250.
-- Deposits below 500 that were marked COMPLETE/LATE under the old range
-- (e.g. Deja_Kamari MATERIAL 250) are NOT lunas: revert to PENDING while
-- keeping the deposited quantity so the member only tops up the shortfall.
-- Weekly XP granted for those rows is removed and totalXp/streak adjusted
-- so completing the top-up later grants XP exactly once.
WITH corrected AS (
    UPDATE "contributions" c
    SET "status" = 'PENDING',
        "previouslyCreditedQuantity" = c."quantity",
        "verifiedAt" = NULL,
        "verifiedById" = NULL,
        "notes" = COALESCE(c."notes" || ' ', '') || '[KOREKSI KUOTA] Material kuota 500, setoran ' || c."quantity" || ' belum lunas, kurang ' || (500 - c."quantity") || ' lagi.',
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE c."method" = 'MATERIAL'
      AND c."quantity" < 500
      AND c."status" IN ('COMPLETE', 'LATE')
    RETURNING c."id", c."memberId", c."periodId", c."quantity", c."isLate"
),
removed_xp AS (
    DELETE FROM "xp_transactions" x
    USING corrected
    WHERE x."uniqueRewardKey" = corrected."memberId"::text || ':' || corrected."periodId"::text || ':WEEKLY'
    RETURNING x."memberId", x."amount", corrected."isLate"
),
xp_totals AS (
    SELECT "memberId",
           SUM("amount") AS xp_sum,
           COUNT(*) FILTER (WHERE NOT "isLate") AS streak_count
    FROM removed_xp
    GROUP BY "memberId"
)
UPDATE "members" m
SET "totalXp" = GREATEST(0, m."totalXp" - xp_totals.xp_sum),
    "weeklyStreak" = GREATEST(0, m."weeklyStreak" - xp_totals.streak_count),
    "updatedAt" = CURRENT_TIMESTAMP
FROM xp_totals
WHERE m."id" = xp_totals."memberId";

INSERT INTO "audit_logs" ("id", "actorName", "action", "entityType", "entityId", "newValue", "reason", "createdAt")
SELECT gen_random_uuid(), 'System', 'CONTRIBUTION_QUOTA_CORRECTED', 'Contribution', c."id"::text,
       jsonb_build_object('memberId', c."memberId", 'method', 'MATERIAL', 'quantity', c."quantity", 'quota', 500, 'status', 'PENDING'),
       'Koreksi kuota Material 500: setoran di bawah 500 belum lunas',
       CURRENT_TIMESTAMP
FROM "contributions" c
WHERE c."method" = 'MATERIAL' AND c."quantity" < 500 AND c."status" = 'PENDING'
  AND c."notes" LIKE '%[KOREKSI KUOTA]%';
