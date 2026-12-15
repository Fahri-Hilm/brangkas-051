-- Owner decision 2026-12-16: Material quota is 200/week (not 150, not 500).
-- For the current 2026-W50 period, the three real Material deposits that were
-- pending under the brief 500 quota (250, 250, 400) are now complete.
-- Their quantities/progress are preserved, inventory was already credited,
-- excess becomes carryover credit, and weekly XP/streak are granted once.
WITH owner_user AS (
    SELECT u."id", u."displayName"
    FROM "users" u
    JOIN "roles" r ON r."id" = u."roleId"
    WHERE r."name" = 'OWNER' AND u."isActive" = true
    ORDER BY u."createdAt" ASC
    LIMIT 1
),
completed AS (
    UPDATE "contributions" c
    SET "status" = 'COMPLETE',
        "creditEarned" = c."quantity" - 200,
        "verifiedById" = (SELECT "id" FROM owner_user),
        "verifiedAt" = CURRENT_TIMESTAMP,
        "isLate" = false,
        "notes" = COALESCE(c."notes" || ' ', '') ||
          '[KUOTA MATERIAL 200] Setoran ' || c."quantity" ||
          ' COMPLETE minggu ini, kelebihan ' || (c."quantity" - 200) ||
          ' jadi kredit minggu depan.',
        "updatedAt" = CURRENT_TIMESTAMP
    FROM "contribution_periods" p
    WHERE p."id" = c."periodId"
      AND p."weekKey" = '2026-W50'
      AND c."method" = 'MATERIAL'
      AND c."quantity" >= 200
      AND c."status" IN ('PENDING', 'REVIEW')
    RETURNING c."id", c."memberId", c."periodId", c."quantity",
              (c."quantity" - 200) AS excess
),
credit_balances AS (
    INSERT INTO "member_credits" ("id", "memberId", "method", "balance", "createdAt", "updatedAt")
    SELECT gen_random_uuid(), completed."memberId", 'MATERIAL', completed.excess,
           CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    FROM completed
    WHERE completed.excess > 0
    ON CONFLICT ("memberId", "method") DO UPDATE
      SET "balance" = "member_credits"."balance" + EXCLUDED."balance",
          "updatedAt" = CURRENT_TIMESTAMP
    RETURNING "memberId", "balance"
),
credit_ledger AS (
    INSERT INTO "contribution_credit_transactions"
      ("id", "memberId", "method", "txType", "delta", "balanceAfter",
       "sourceContributionId", "idempotencyKey", "reason", "createdAt")
    SELECT gen_random_uuid(), completed."memberId", 'MATERIAL',
           'EARNED_OVERPAYMENT', completed.excess, credit_balances."balance",
           completed."id", 'credit-earn:' || completed."id"::text,
           'Kelebihan setoran MATERIAL ' || completed."quantity" ||
             ' di atas kuota 200 jadi kredit minggu depan',
           CURRENT_TIMESTAMP
    FROM completed
    JOIN credit_balances ON credit_balances."memberId" = completed."memberId"
    WHERE completed.excess > 0
    ON CONFLICT ("idempotencyKey") DO NOTHING
    RETURNING "id"
),
xp_inserted AS (
    INSERT INTO "xp_transactions"
      ("id", "memberId", "periodId", "amount", "txType", "reason",
       "uniqueRewardKey", "createdById", "createdAt")
    SELECT gen_random_uuid(), completed."memberId", completed."periodId", 100,
           'WEEKLY_REWARD',
           'Setoran 2026-W50 (MATERIAL: ' || completed."quantity" || ')',
           completed."memberId"::text || ':' || completed."periodId"::text || ':WEEKLY',
           (SELECT "id" FROM owner_user), CURRENT_TIMESTAMP
    FROM completed
    ON CONFLICT ("uniqueRewardKey") DO NOTHING
    RETURNING "memberId", "amount"
),
member_totals AS (
    SELECT "memberId", SUM("amount") AS xp_sum, COUNT(*) AS streak_count
    FROM xp_inserted
    GROUP BY "memberId"
),
members_updated AS (
    UPDATE "members" m
    SET "totalXp" = m."totalXp" + member_totals.xp_sum,
        "weeklyStreak" = m."weeklyStreak" + member_totals.streak_count,
        "updatedAt" = CURRENT_TIMESTAMP
    FROM member_totals
    WHERE m."id" = member_totals."memberId"
    RETURNING m."id"
)
INSERT INTO "audit_logs"
  ("id", "actorId", "actorName", "action", "entityType", "entityId",
   "previousValue", "newValue", "reason", "createdAt")
SELECT gen_random_uuid(),
       (SELECT "id" FROM owner_user),
       COALESCE((SELECT "displayName" FROM owner_user), 'System'),
       'CONTRIBUTION_MATERIAL_QUOTA_200_COMPLETE',
       'Contribution', completed."id"::text,
       jsonb_build_object('status', 'PENDING', 'method', 'MATERIAL',
                          'quantity', completed."quantity", 'quota', 500),
       jsonb_build_object('status', 'COMPLETE', 'method', 'MATERIAL',
                          'quantity', completed."quantity", 'quota', 200,
                          'creditEarned', completed.excess),
       'Kuota Material diubah Owner menjadi 200/minggu; progres setoran dipertahankan dan kelebihan jadi kredit',
       CURRENT_TIMESTAMP
FROM completed;
