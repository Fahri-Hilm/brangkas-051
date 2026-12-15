-- Portfolio history/culture: ACT videos (YouTube ID only), BLOODLINE
-- family photos and territory map image stored in PostgreSQL like
-- proof/audio because binary cannot ride the snapshot push. Additive.
CREATE TABLE "portfolio_acts" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "youtubeId" TEXT NOT NULL,
    "synopsisId" TEXT NOT NULL,
    "synopsisEn" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "portfolio_acts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "portfolio_acts_isPublished_sortOrder_idx" ON "portfolio_acts"("isPublished", "sortOrder");
ALTER TABLE "portfolio_acts" ADD CONSTRAINT "portfolio_acts_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "portfolio_photos" (
    "id" UUID NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "captionId" TEXT NOT NULL DEFAULT '',
    "captionEn" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "uploadedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "portfolio_photos_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "portfolio_photos_sortOrder_createdAt_idx" ON "portfolio_photos"("sortOrder", "createdAt");
ALTER TABLE "portfolio_photos" ADD CONSTRAINT "portfolio_photos_uploadedById_fkey"
    FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "portfolio_map" (
    "id" UUID NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "portfolio_map_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "portfolio_map" ADD CONSTRAINT "portfolio_map_uploadedById_fkey"
    FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
