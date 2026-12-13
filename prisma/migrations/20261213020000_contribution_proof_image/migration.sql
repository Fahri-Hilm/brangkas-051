-- Proof images stored in PostgreSQL (Heroku essential-0). Rows are
-- size-capped by the application and expire after 90 days.
CREATE TABLE "contribution_proofs" (
    "id" UUID NOT NULL,
    "contributionId" UUID NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contribution_proofs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "contribution_proofs_contributionId_key" ON "contribution_proofs"("contributionId");

CREATE INDEX "contribution_proofs_expiresAt_idx" ON "contribution_proofs"("expiresAt");

ALTER TABLE "contribution_proofs" ADD CONSTRAINT "contribution_proofs_contributionId_fkey" FOREIGN KEY ("contributionId") REFERENCES "contributions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "contribution_proofs" ADD CONSTRAINT "contribution_proofs_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
