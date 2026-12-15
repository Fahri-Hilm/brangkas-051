import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";

const updateMemberSchema = z.object({
  rpNickname: z.string().trim().min(2).max(40).optional(),
  profileImage: z.string().trim().url().optional().or(z.literal("")).nullable(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  privateNotes: z.string().max(1000).optional().nullable(),
  reason: z.string().max(300).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireMemberAccessForApi();
    const { id } = await context.params;
    const session = await getSession();
    const isPrivileged = Boolean(session);

    const member = await prisma.member.findUnique({
      where: { id },
      select: {
        id: true,
        rpNickname: true,
        profileImage: true,
        joinDate: true,
        status: true,
        totalXp: true,
        weeklyStreak: true,
        privateNotes: isPrivileged,
        createdAt: true,
        updatedAt: true,
        currentRank: true,
        contributions: {
          orderBy: { period: { startAt: "desc" } },
          take: 25,
          select: {
            id: true,
            method: true,
            quantity: true,
            status: true,
            isLate: true,
            submittedAt: true,
            verifiedAt: true,
            period: {
              select: { id: true, weekKey: true, label: true },
            },
          },
        },
        xpHistory: {
          orderBy: { createdAt: "desc" },
          take: 25,
          select: {
            id: true,
            amount: true,
            txType: true,
            reason: true,
            createdAt: true,
            period: { select: { weekKey: true } },
          },
        },
        rankHistory: {
          orderBy: { createdAt: "desc" },
          take: 15,
          select: {
            id: true,
            reason: true,
            createdAt: true,
            previousRank: { select: { name: true } },
            newRank: { select: { name: true, badgeColor: true } },
          },
        },
      },
    });

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const allRanks = await prisma.hoodRank.findMany({
      orderBy: { order: "asc" },
    });

    return NextResponse.json({ member, allRanks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(["OWNER"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateMemberSchema.parse(body);

    const existing = await prisma.member.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.member.update({
        where: { id },
        data: {
          ...(parsed.rpNickname ? { rpNickname: parsed.rpNickname } : {}),
          ...(parsed.profileImage !== undefined
            ? { profileImage: parsed.profileImage || null }
            : {}),
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(parsed.privateNotes !== undefined
            ? { privateNotes: parsed.privateNotes || null }
            : {}),
        },
        include: { currentRank: true },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action:
            parsed.status && parsed.status !== existing.status
              ? parsed.status === "INACTIVE"
                ? "MEMBER_DEACTIVATED"
                : "MEMBER_REACTIVATED"
              : "MEMBER_UPDATED",
          entityType: "Member",
          entityId: id,
          previousValue: {
            rpNickname: existing.rpNickname,
            status: existing.status,
          },
          newValue: {
            rpNickname: m.rpNickname,
            status: m.status,
          },
          reason: parsed.reason,
        },
        tx
      );

      return m;
    });

    return NextResponse.json({ member: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
