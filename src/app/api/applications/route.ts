import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { recruitmentStatusUpdateSchema } from "@/lib/recruitment";

/**
 * Dashboard-only recruitment review. Both GET and PATCH require an
 * OWNER or BENDAHARA session; applications (incl. contact/motivation)
 * are never exposed on any public route.
 */
const PRIVILEGED_ROLES = ["OWNER", "BENDAHARA"] as const;

export async function GET() {
  try {
    await requireAuth([...PRIVILEGED_ROLES]);

    const applications = await prisma.recruitmentApplication.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        icName: true,
        nickname: true,
        contact: true,
        motivation: true,
        status: true,
        reviewedAt: true,
        createdAt: true,
        reviewedBy: { select: { displayName: true } },
      },
    });

    return NextResponse.json(
      { applications },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([...PRIVILEGED_ROLES]);
    const body = await req.json();
    const { id, status } = recruitmentStatusUpdateSchema.parse(body);

    const existing = await prisma.recruitmentApplication.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Lamaran tidak ditemukan." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.recruitmentApplication.update({
        where: { id },
        data: {
          status,
          // Back to PENDING = un-reviewed again.
          reviewedById: status === "PENDING" ? null : session.userId,
          reviewedAt: status === "PENDING" ? null : new Date(),
        },
        select: {
          id: true,
          icName: true,
          nickname: true,
          contact: true,
          motivation: true,
          status: true,
          reviewedAt: true,
          createdAt: true,
          reviewedBy: { select: { displayName: true } },
        },
      });

      // Audit carries status only — never contact/motivation contents.
      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "RECRUITMENT_STATUS_UPDATED",
          entityType: "RecruitmentApplication",
          entityId: row.id,
          previousValue: { status: existing.status },
          newValue: { status: row.status },
        },
        tx
      );

      return row;
    });

    return NextResponse.json(
      { application: updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
