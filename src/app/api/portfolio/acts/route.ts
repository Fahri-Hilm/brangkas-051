import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { recordAuditLog } from "@/lib/audit";
import { parseYouTubeVideoId } from "@/lib/portfolio-media";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const actSchema = z.object({
  title: z.string().trim().min(1).max(160),
  youtubeUrl: z.string().trim().min(1).max(500),
  synopsisId: z.string().trim().min(1).max(2000),
  synopsisEn: z.string().trim().max(2000).default(""),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isPublished: z.boolean().default(true),
});

/** Public: published ACTs. Owner (?all=1 with session): everything. */
export async function GET(req: NextRequest) {
  try {
    const all = req.nextUrl.searchParams.get("all") === "1";
    if (all) await requireAuth(["OWNER"]);
    const acts = await prisma.portfolioAct.findMany({
      where: all ? undefined : { isPublished: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true, title: true, youtubeId: true, synopsisId: true,
        synopsisEn: true, sortOrder: true, isPublished: true, createdAt: true,
      },
    }).catch(() => []);
    return NextResponse.json({ acts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = actSchema.parse(await req.json());
    const youtubeId = parseYouTubeVideoId(body.youtubeUrl);
    if (!youtubeId) {
      return NextResponse.json(
        { error: "Link YouTube tidak valid." },
        { status: 400 }
      );
    }
    const act = await prisma.$transaction(async (tx) => {
      const created = await tx.portfolioAct.create({
        data: {
          title: body.title, youtubeId, synopsisId: body.synopsisId,
          synopsisEn: body.synopsisEn, sortOrder: body.sortOrder,
          isPublished: body.isPublished, createdById: session.userId,
        },
      });
      await recordAuditLog({
        actorId: session.userId, actorName: session.displayName,
        action: "PORTFOLIO_ACT_CREATED", entityType: "PortfolioAct",
        entityId: created.id,
        newValue: { title: created.title, youtubeId, isPublished: created.isPublished },
      }, tx);
      return created;
    });
    return NextResponse.json({ act }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
