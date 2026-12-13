import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { resolveAndParseVideoUrl } from "@/lib/video-embed";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";

const createActSchema = z.object({
  actNumber: z.number().int().min(1).max(999).optional(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional(),
  url: z.string().trim().url(),
  isPublished: z.boolean().optional(),
});

export async function GET() {
  try {
    const session = await getSession();
    const isOwner = session?.role === "OWNER";

    const acts = await prisma.portfolioAct.findMany({
      where: isOwner ? {} : { isPublished: true },
      orderBy: [{ actNumber: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        actNumber: true,
        title: true,
        description: true,
        platform: true,
        sourceUrl: true,
        embedUrl: true,
        videoId: true,
        isPublished: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ acts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = createActSchema.parse(body);

    const video = await resolveAndParseVideoUrl(parsed.url);
    if (!video) {
      return NextResponse.json(
        {
          error:
            "URL tidak dikenali. Gunakan link YouTube (youtube.com/watch?v=... atau youtu.be/...) atau TikTok (tiktok.com/@user/video/ID).",
        },
        { status: 400 }
      );
    }

    const latest = await prisma.portfolioAct.findFirst({
      orderBy: { actNumber: "desc" },
      select: { actNumber: true },
    });
    const nextActNumber = parsed.actNumber ?? (latest?.actNumber ?? 0) + 1;

    const act = await prisma.$transaction(async (tx) => {
      const created = await tx.portfolioAct.create({
        data: {
          actNumber: nextActNumber,
          title: parsed.title,
          description: parsed.description || null,
          platform: video.platform,
          sourceUrl: video.normalizedUrl,
          embedUrl: video.embedUrl,
          videoId: video.videoId,
          isPublished: parsed.isPublished ?? true,
          createdById: session.userId,
        },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "PORTFOLIO_ACT_CREATED",
          entityType: "PortfolioAct",
          entityId: created.id,
          newValue: {
            actNumber: created.actNumber,
            title: created.title,
            platform: created.platform,
          },
        },
        tx
      );

      return created;
    });

    return NextResponse.json({ act }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing act id" }, { status: 400 });
    }

    const existing = await prisma.portfolioAct.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "ACT not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.portfolioAct.delete({ where: { id } });
      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "PORTFOLIO_ACT_DELETED",
          entityType: "PortfolioAct",
          entityId: id,
          previousValue: {
            actNumber: existing.actNumber,
            title: existing.title,
          },
        },
        tx
      );
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
