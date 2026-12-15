import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(5).max(5000),
  category: z.enum([
    "GENERAL",
    "CONTRIBUTION",
    "RULES",
    "INVENTORY",
    "EVENTS",
    "IMPORTANT_NOTICE",
  ]),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

const patchAnnouncementSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(3).max(160).optional(),
  content: z.string().trim().min(5).max(5000).optional(),
  category: z
    .enum([
      "GENERAL",
      "CONTRIBUTION",
      "RULES",
      "INVENTORY",
      "EVENTS",
      "IMPORTANT_NOTICE",
    ])
    .optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

export async function GET() {
  try {
    await requireMemberAccessForApi();
    const session = await getSession();
    const isPrivileged = Boolean(session);

    const announcements = await prisma.announcement.findMany({
      where: isPrivileged ? {} : { status: "PUBLISHED" },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        title: true,
        content: true,
        category: true,
        status: true,
        publishedAt: true,
        createdAt: true,
        ...(isPrivileged ? { author: { select: { displayName: true } } } : {}),
      },
    });

    return NextResponse.json({ announcements });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = createAnnouncementSchema.parse(body);

    const status = parsed.status ?? "PUBLISHED";
    const announcement = await prisma.$transaction(async (tx) => {
      const created = await tx.announcement.create({
        data: {
          title: parsed.title,
          content: parsed.content,
          category: parsed.category,
          status,
          publishedAt: status === "PUBLISHED" ? new Date() : null,
          authorId: session.userId,
        },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "ANNOUNCEMENT_CREATED",
          entityType: "Announcement",
          entityId: created.id,
          newValue: { title: created.title, status: created.status },
        },
        tx
      );

      return created;
    });

    return NextResponse.json({ announcement }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = patchAnnouncementSchema.parse(body);

    const existing = await prisma.announcement.findUnique({
      where: { id: parsed.id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Announcement not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextStatus = parsed.status ?? existing.status;
      const a = await tx.announcement.update({
        where: { id: parsed.id },
        data: {
          ...(parsed.title ? { title: parsed.title } : {}),
          ...(parsed.content ? { content: parsed.content } : {}),
          ...(parsed.category ? { category: parsed.category } : {}),
          status: nextStatus,
          publishedAt:
            nextStatus === "PUBLISHED" && !existing.publishedAt
              ? new Date()
              : existing.publishedAt,
        },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "ANNOUNCEMENT_UPDATED",
          entityType: "Announcement",
          entityId: a.id,
          previousValue: { status: existing.status, title: existing.title },
          newValue: { status: a.status, title: a.title },
        },
        tx
      );

      return a;
    });

    return NextResponse.json({ announcement: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
