-- Portfolio theme audio (owner-uploaded MP3 stored in PostgreSQL, like
-- proof images, because binary files cannot ride the snapshot push).
-- Additive only: one current track row, replaced on re-upload.
CREATE TABLE "portfolio_audio" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolio_audio_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "portfolio_audio" ADD CONSTRAINT "portfolio_audio_uploadedById_fkey"
    FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
