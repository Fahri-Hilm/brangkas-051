import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { recordAuditLog } from "@/lib/audit";
import {
  MAX_PORTFOLIO_PHOTO_BYTES,
  MAX_PORTFOLIO_PHOTOS,
  MAX_TOTAL_PORTFOLIO_PHOTO_BYTES,
  validatePortfolioImageUpload,
} from "@/lib/portfolio-media";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Public BLOODLINE metadata (image bytes via /[id]). */
export async function GET() {
  try {
    const photos = await prisma.portfolioPhoto.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true, captionId: true, captionEn: true, sortOrder: true,
        mimeType: true, sizeBytes: true, createdAt: true,
      },
    }).catch(() => []);
    return NextResponse.json({ photos });
  } catch (error) {
    return handleApiError(error);
  }
}

/** OWNER upload (browser compresses first; server cap is hard). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File foto wajib diupload." }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = validatePortfolioImageUpload({
      size: file.size, bytes,
      maxBytes: MAX_PORTFOLIO_PHOTO_BYTES, label: "Foto keluarga",
    });
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: validation.status });
    }
    const captionId = String(form.get("captionId") ?? "").trim().slice(0, 300);
    const captionEn = String(form.get("captionEn") ?? "").trim().slice(0, 300);
    const sortOrder = Math.max(0, Math.min(9999, Number(form.get("sortOrder") ?? 0) || 0));

    const photo = await prisma.$transaction(async (tx) => {
      const agg = await tx.portfolioPhoto.aggregate({
        _count: true, _sum: { sizeBytes: true },
      });
      if (agg._count >= MAX_PORTFOLIO_PHOTOS) {
        throw Object.assign(new Error(`Album maksimal ${MAX_PORTFOLIO_PHOTOS} foto.`), { status: 413 });
      }
      if ((agg._sum.sizeBytes ?? 0) + file.size > MAX_TOTAL_PORTFOLIO_PHOTO_BYTES) {
        throw Object.assign(new Error("Total album keluarga penuh. Hapus foto lama dulu."), { status: 413 });
      }
      const created = await tx.portfolioPhoto.create({
        data: {
          data: Buffer.from(bytes), mimeType: validation.mimeType,
          sizeBytes: file.size, captionId, captionEn, sortOrder,
          uploadedById: session.userId,
        },
        select: { id: true, captionId: true, captionEn: true, sortOrder: true, sizeBytes: true },
      });
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_PHOTO_UPLOADED", entityType: "PortfolioPhoto",
        entityId: created.id, newValue: { captionId, sizeBytes: file.size },
      }, tx);
      return created;
    });
    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "status" in error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Upload ditolak." },
        { status: Number((error as { status: unknown }).status) || 400 }
      );
    }
    return handleApiError(error);
  }
}
