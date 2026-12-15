import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";

const createMemberSchema = z.object({
  rpNickname: z.string().trim().min(2).max(40),
  profileImage: z.string().trim().url().optional().or(z.literal("")),
  joinDate: z.string().optional(),
  privateNotes: z.string().max(1000).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireMemberAccessForApi();
    const session = await getSession();
    const isPrivileged = Boolean(session);
    const currentPeriod = await ensureCurrentPeriod();

    const statusFilter = req.nextUrl.searchParams.get("status");
    const search = req.nextUrl.searchParams.get("q")?.trim();

    const members = await prisma.member.findMany({
      where: {
        ...(statusFilter === "ACTIVE" || statusFilter === "INACTIVE"
          ? { status: statusFilter }
          : {}),
        ...(search
          ? { rpNickname: { contains: search, mode: "insensitive" } }
          : {}),
      },
      orderBy: [
        { status: "asc" },
        { currentRank: { order: "desc" } },
        { totalXp: "desc" },
        { rpNickname: "asc" },
      ],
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
        currentRank: {
          select: { id: true, name: true, order: true, badgeColor: true },
        },
        contributions: {
          where: { periodId: currentPeriod.id },
          take: 1,
          select: {
            id: true,
            status: true,
            method: true,
            quantity: true,
          },
        },
      },
    });

    return NextResponse.json({
      period: { id: currentPeriod.id, label: currentPeriod.label },
      members: members.map((m) => ({
        ...m,
        currentContribution: m.contributions[0] ?? null,
        contributions: undefined,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = createMemberSchema.parse(body);

    const existing = await prisma.member.findUnique({
      where: { rpNickname: parsed.rpNickname },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Member with this RP nickname already exists." },
        { status: 409 }
      );
    }

    const currentPeriod = await ensureCurrentPeriod();
    const starterRank = await prisma.hoodRank.findFirst({
      orderBy: { order: "asc" },
    });

    const member = await prisma.$transaction(async (tx) => {
      const created = await tx.member.create({
        data: {
          rpNickname: parsed.rpNickname,
          profileImage: parsed.profileImage || null,
          joinDate: parsed.joinDate ? new Date(parsed.joinDate) : new Date(),
          status: "ACTIVE",
          currentRankId: starterRank?.id ?? null,
          privateNotes: parsed.privateNotes || null,
          createdById: session.userId,
        },
        include: { currentRank: true },
      });

      await tx.contribution.create({
        data: {
          memberId: created.id,
          periodId: currentPeriod.id,
          status: "PENDING",
          quantity: 0,
        },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "MEMBER_CREATED",
          entityType: "Member",
          entityId: created.id,
          newValue: {
            rpNickname: created.rpNickname,
            status: created.status,
          },
        },
        tx
      );

      return created;
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
