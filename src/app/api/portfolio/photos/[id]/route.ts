import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Public image bytes with cache headers. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const photo = await prisma.portfolioPhoto.findUnique({ where: { id } }).catch(() => null);
    if (!photo) return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
    const etag = `"bloodline-${photo.updatedAt.getTime()}-${photo.sizeBytes}"`;
    if (req.headers.get("if-none-match") === etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag } });
    }
    return new NextResponse(new Uint8Array(Buffer.from(photo.data)), {
      headers: {
        "Content-Type": photo.mimeType,
        "Content-Length": String(photo.sizeBytes),
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        ETag: etag,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

const patchSchema = z.object({
  captionId: z.string().trim().max(300).optional(),
  captionEn: z.string().trim().max(300).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(["OWNER"]);
    const { id } = await params;
    const body = patchSchema.parse(await req.json());
    const photo = await prisma.$transaction(async (tx) => {
      const updated = await tx.portfolioPhoto.update({
        where: { id }, data: body,
        select: { id: true, captionId: true, captionEn: true, sortOrder: true },
      });
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_PHOTO_UPDATED", entityType: "PortfolioPhoto",
        entityId: id, newValue: body,
      }, tx);
      return updated;
    });
    return NextResponse.json({ photo });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(["OWNER"]);
    const { id } = await params;
    await prisma.$transaction(async (tx) => {
      await tx.portfolioPhoto.delete({ where: { id } });
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_PHOTO_DELETED", entityType: "PortfolioPhoto", entityId: id,
      }, tx);
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
