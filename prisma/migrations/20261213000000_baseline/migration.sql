-- Baseline for the schema that was previously managed with `prisma db push`.
-- Existing databases must be synchronized and this migration marked applied
-- by scripts/migrate-release.mjs; it must not be replayed over live tables.

CREATE TYPE "RoleName" AS ENUM ('OWNER', 'BENDAHARA');
CREATE TYPE "MemberStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "ContributionMethod" AS ENUM ('DAUN_KANABIS', 'MATERIAL', 'UANG_IC');
CREATE TYPE "ContributionStatus" AS ENUM ('COMPLETE', 'PENDING', 'REVIEW', 'LATE', 'INACTIVE');
CREATE TYPE "InventoryCategory" AS ENUM ('DAUN_KANABIS', 'MATERIAL', 'UANG_IC', 'AMMO', 'KEVLAR', 'OTHER_EQUIPMENT');
CREATE TYPE "InventoryTxType" AS ENUM ('IN', 'OUT', 'ADJUSTMENT');
CREATE TYPE "FinancialTxType" AS ENUM ('INCOMING', 'OUTGOING', 'ADJUSTMENT');
CREATE TYPE "VerificationStatus" AS ENUM ('VERIFIED', 'PENDING', 'REJECTED');
CREATE TYPE "XpTxType" AS ENUM ('WEEKLY_REWARD', 'LATE_REWARD', 'OWNER_ADJUSTMENT');
CREATE TYPE "AnnouncementCategory" AS ENUM ('GENERAL', 'CONTRIBUTION', 'RULES', 'INVENTORY', 'EVENTS', 'IMPORTANT_NOTICE');
CREATE TYPE "AnnouncementStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "name" "RoleName" NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "roleId" UUID NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "hood_ranks" (
    "id" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "minXp" INTEGER,
    "badgeColor" TEXT NOT NULL DEFAULT '#A71924',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "hood_ranks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "members" (
    "id" UUID NOT NULL,
    "rpNickname" TEXT NOT NULL,
    "profileImage" TEXT,
    "joinDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "MemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "totalXp" INTEGER NOT NULL DEFAULT 0,
    "weeklyStreak" INTEGER NOT NULL DEFAULT 0,
    "currentRankId" UUID,
    "privateNotes" TEXT,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "contribution_periods" (
    "id" UUID NOT NULL,
    "weekKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "contribution_periods_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "contributions" (
    "id" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "periodId" UUID NOT NULL,
    "method" "ContributionMethod",
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "status" "ContributionStatus" NOT NULL DEFAULT 'PENDING',
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "submittedAt" TIMESTAMP(3),
    "recordedById" UUID,
    "verifiedById" UUID,
    "verifiedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "contributions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "inventory_items" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" "InventoryCategory" NOT NULL,
    "currentQuantity" INTEGER NOT NULL DEFAULT 0,
    "unit" TEXT NOT NULL,
    "publicVisible" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "inventory_transactions" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "txType" "InventoryTxType" NOT NULL,
    "description" TEXT NOT NULL,
    "relatedRef" TEXT,
    "idempotencyKey" TEXT,
    "publicVisible" BOOLEAN NOT NULL DEFAULT true,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "financial_transactions" (
    "id" UUID NOT NULL,
    "txType" "FinancialTxType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "publicVisible" BOOLEAN NOT NULL DEFAULT false,
    "relatedContributionId" UUID,
    "reversalOfId" UUID,
    "idempotencyKey" TEXT,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "financial_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "xp_transactions" (
    "id" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "periodId" UUID,
    "amount" INTEGER NOT NULL,
    "txType" "XpTxType" NOT NULL,
    "reason" TEXT NOT NULL,
    "uniqueRewardKey" TEXT,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "xp_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rank_history" (
    "id" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "previousRankId" UUID,
    "newRankId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "rank_history_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" "AnnouncementCategory" NOT NULL DEFAULT 'GENERAL',
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "previousValue" JSONB,
    "newValue" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "system_settings" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE UNIQUE INDEX "hood_ranks_order_key" ON "hood_ranks"("order");
CREATE UNIQUE INDEX "hood_ranks_name_key" ON "hood_ranks"("name");
CREATE UNIQUE INDEX "members_rpNickname_key" ON "members"("rpNickname");
CREATE UNIQUE INDEX "contribution_periods_weekKey_key" ON "contribution_periods"("weekKey");
CREATE UNIQUE INDEX "contributions_memberId_periodId_key" ON "contributions"("memberId", "periodId");
CREATE UNIQUE INDEX "inventory_items_name_key" ON "inventory_items"("name");
CREATE UNIQUE INDEX "inventory_transactions_idempotencyKey_key" ON "inventory_transactions"("idempotencyKey");
CREATE UNIQUE INDEX "financial_transactions_reversalOfId_key" ON "financial_transactions"("reversalOfId");
CREATE UNIQUE INDEX "financial_transactions_idempotencyKey_key" ON "financial_transactions"("idempotencyKey");
CREATE UNIQUE INDEX "xp_transactions_uniqueRewardKey_key" ON "xp_transactions"("uniqueRewardKey");
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");

CREATE INDEX "users_roleId_idx" ON "users"("roleId");
CREATE INDEX "members_status_idx" ON "members"("status");
CREATE INDEX "members_totalXp_idx" ON "members"("totalXp" DESC);
CREATE INDEX "members_currentRankId_idx" ON "members"("currentRankId");
CREATE INDEX "contribution_periods_startAt_endAt_idx" ON "contribution_periods"("startAt", "endAt");
CREATE INDEX "contributions_periodId_status_idx" ON "contributions"("periodId", "status");
CREATE INDEX "contributions_memberId_idx" ON "contributions"("memberId");
CREATE INDEX "inventory_items_category_idx" ON "inventory_items"("category");
CREATE INDEX "inventory_transactions_itemId_createdAt_idx" ON "inventory_transactions"("itemId", "createdAt" DESC);
CREATE INDEX "inventory_transactions_txType_idx" ON "inventory_transactions"("txType");
CREATE INDEX "financial_transactions_txType_createdAt_idx" ON "financial_transactions"("txType", "createdAt" DESC);
CREATE INDEX "financial_transactions_verificationStatus_idx" ON "financial_transactions"("verificationStatus");
CREATE INDEX "xp_transactions_memberId_createdAt_idx" ON "xp_transactions"("memberId", "createdAt" DESC);
CREATE INDEX "xp_transactions_periodId_idx" ON "xp_transactions"("periodId");
CREATE INDEX "rank_history_memberId_createdAt_idx" ON "rank_history"("memberId", "createdAt" DESC);
CREATE INDEX "announcements_status_publishedAt_idx" ON "announcements"("status", "publishedAt" DESC);
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt" DESC);

ALTER TABLE "users" ADD CONSTRAINT "users_roleId_fkey"
    FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "members" ADD CONSTRAINT "members_currentRankId_fkey"
    FOREIGN KEY ("currentRankId") REFERENCES "hood_ranks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "members" ADD CONSTRAINT "members_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_periodId_fkey"
    FOREIGN KEY ("periodId") REFERENCES "contribution_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_recordedById_fkey"
    FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_verifiedById_fkey"
    FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "inventory_transactions_itemId_fkey"
    FOREIGN KEY ("itemId") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "inventory_transactions_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_relatedContributionId_fkey"
    FOREIGN KEY ("relatedContributionId") REFERENCES "contributions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_periodId_fkey"
    FOREIGN KEY ("periodId") REFERENCES "contribution_periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "xp_transactions" ADD CONSTRAINT "xp_transactions_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rank_history" ADD CONSTRAINT "rank_history_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rank_history" ADD CONSTRAINT "rank_history_previousRankId_fkey"
    FOREIGN KEY ("previousRankId") REFERENCES "hood_ranks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "rank_history" ADD CONSTRAINT "rank_history_newRankId_fkey"
    FOREIGN KEY ("newRankId") REFERENCES "hood_ranks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_authorId_fkey"
    FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
