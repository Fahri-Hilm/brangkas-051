-- Rekrutmen Prospek: additive only. Applications are private; only
-- OWNER/BENDAHARA can list them through the dashboard API.
CREATE TYPE "RecruitmentStatus" AS ENUM ('PENDING', 'REVIEWED', 'ACCEPTED', 'REJECTED');

CREATE TABLE "recruitment_applications" (
    "id" UUID NOT NULL,
    "icName" TEXT NOT NULL,
    "nickname" TEXT,
    "contact" TEXT,
    "motivation" TEXT,
    "status" "RecruitmentStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_applications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "recruitment_applications_status_createdAt_idx" ON "recruitment_applications"("status", "createdAt" DESC);

ALTER TABLE "recruitment_applications" ADD CONSTRAINT "recruitment_applications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
