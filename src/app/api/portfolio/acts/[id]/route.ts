import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { recordAuditLog } from "@/lib/audit";
import { parseYouTubeVideoId } from "@/lib/portfolio-media";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  youtubeUrl: z.string().trim().min(1).max(500).optional(),
  synopsisId: z.string().trim().min(1).max(2000).optional(),
  synopsisEn: z.string().trim().max(2000).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(["OWNER"]);
    const { id } = await params;
    const body = patchSchema.parse(await req.json());
    const data: Record<string, unknown> = { ...body };
    delete data.youtubeUrl;
    if (body.youtubeUrl) {
      const youtubeId = parseYouTubeVideoId(body.youtubeUrl);
      if (!youtubeId) {
        return NextResponse.json({ error: "Link YouTube tidak valid." }, { status: 400 });
      }
      data.youtubeId = youtubeId;
    }
    const act = await prisma.$transaction(async (tx) => {
      const updated = await tx.portfolioAct.update({ where: { id }, data });
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_ACT_UPDATED", entityType: "PortfolioAct",
        entityId: id, newValue: { title: updated.title, isPublished: updated.isPublished, sortOrder: updated.sortOrder },
      }, tx);
      return updated;
    });
    return NextResponse.json({ act });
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
      const existing = await tx.portfolioAct.findUnique({ where: { id } });
      await tx.portfolioAct.delete({ where: { id } });
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_ACT_DELETED", entityType: "PortfolioAct",
        entityId: id, previousValue: existing ? { title: existing.title } : null,
      }, tx);
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
