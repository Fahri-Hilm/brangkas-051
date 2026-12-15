import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { recordAuditLog } from "@/lib/audit";
import {
  MAX_PORTFOLIO_MAP_BYTES,
  validatePortfolioImageUpload,
} from "@/lib/portfolio-media";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function currentMap() {
  return prisma.portfolioMap.findFirst({ orderBy: { updatedAt: "desc" } }).catch(() => null);
}

/** Public territory map image. */
export async function GET(req: NextRequest) {
  try {
    const map = await currentMap();
    if (!map) return NextResponse.json({ error: "Peta teritori belum diupload Owner." }, { status: 404 });
    const etag = `"territory-map-${map.updatedAt.getTime()}-${map.sizeBytes}"`;
    if (req.headers.get("if-none-match") === etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag } });
    }
    return new NextResponse(new Uint8Array(Buffer.from(map.data)), {
      headers: {
        "Content-Type": map.mimeType,
        "Content-Length": String(map.sizeBytes),
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        ETag: etag,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** OWNER upload/replace territory map (single current image). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File peta wajib diupload." }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = validatePortfolioImageUpload({
      size: file.size, bytes, maxBytes: MAX_PORTFOLIO_MAP_BYTES, label: "Peta teritori",
    });
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: validation.status });
    }
    const saved = await prisma.$transaction(async (tx) => {
      await tx.portfolioMap.deleteMany({});
      const created = await tx.portfolioMap.create({
        data: {
          data: Buffer.from(bytes), mimeType: validation.mimeType,
          sizeBytes: file.size, uploadedById: session.userId,
        },
        select: { id: true, sizeBytes: true, updatedAt: true },
      });
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_MAP_UPLOADED", entityType: "PortfolioMap",
        entityId: created.id, newValue: { sizeBytes: file.size },
      }, tx);
      return created;
    });
    return NextResponse.json({ map: saved }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  try {
    const session = await requireAuth(["OWNER"]);
    await prisma.$transaction(async (tx) => {
      await tx.portfolioMap.deleteMany({});
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_MAP_DELETED", entityType: "PortfolioMap", entityId: "current",
      }, tx);
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
