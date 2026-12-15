import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { validateContributionAmount } from "@/lib/rules";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { isProofExpired } from "@/lib/proof-image";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";

const recordContributionSchema = z.object({
  memberId: z.string().uuid(),
  periodId: z.string().uuid().optional(),
  method: z.enum(["DAUN_KANABIS", "MATERIAL", "UANG_IC"]),
  quantity: z.number().int().positive(),
  isLate: z.boolean().optional(),
  notes: z.string().max(500).optional(),
  proofUrl: z
    .string()
    .trim()
    .max(500)
    .url()
    .refine((value) => value.startsWith("https://"), {
      message: "Proof URL must use https.",
    })
    .optional()
    .nullable(),
});

export async function GET(req: NextRequest) {
  try {
    await requireMemberAccessForApi();
    const session = await getSession();
    const isPrivileged = Boolean(session);
    const currentPeriod = await ensureCurrentPeriod();

    const periodId = req.nextUrl.searchParams.get("periodId") || currentPeriod.id;
    const statusFilter = req.nextUrl.searchParams.get("status");

    const [periods, contributions] = await Promise.all([
      prisma.contributionPeriod.findMany({
        orderBy: { startAt: "desc" },
        take: 12,
        select: {
          id: true,
          weekKey: true,
          label: true,
          endAt: true,
          isClosed: true,
        },
      }),
      prisma.contribution.findMany({
        where: {
          periodId,
          ...(statusFilter ? { status: statusFilter as never } : {}),
        },
        orderBy: [{ status: "asc" }, { member: { rpNickname: "asc" } }],
        select: {
          id: true,
          method: true,
          quantity: true,
          status: true,
          isLate: true,
          submittedAt: true,
          verifiedAt: true,
          notes: isPrivileged,
          proofUrl: isPrivileged,
          ...(isPrivileged
            ? { proof: { select: { expiresAt: true } } }
            : {}),
          member: {
            select: {
              id: true,
              rpNickname: true,
              profileImage: true,
              status: true,
              currentRank: { select: { name: true, badgeColor: true } },
            },
          },
          ...(isPrivileged
            ? {
                recordedBy: { select: { displayName: true } },
                verifiedBy: { select: { displayName: true } },
              }
            : {}),
        },
      }),
    ]);

    const now = new Date();
    const rows = contributions.map((row) => {
      if (!isPrivileged) return row;
      const { proof, ...rest } = row as typeof row & {
        proof?: { expiresAt: Date } | null;
      };
      const live = proof && !isProofExpired(proof.expiresAt, now);
      return {
        ...rest,
        hasProof: Boolean(live),
        proofExpiresAt: live ? proof.expiresAt : null,
      };
    });

    return NextResponse.json({
      activePeriodId: currentPeriod.id,
      selectedPeriodId: periodId,
      periods,
      contributions: rows,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER", "BENDAHARA"]);
    const body = await req.json();
    const parsed = recordContributionSchema.parse(body);

    const currentPeriod = await ensureCurrentPeriod();
    const targetPeriodId = parsed.periodId || currentPeriod.id;

    const member = await prisma.member.findUnique({
      where: { id: parsed.memberId },
    });
    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    if (member.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Inactive members cannot receive new contribution obligations." },
        { status: 400 }
      );
    }

    const validation = validateContributionAmount(parsed.method, parsed.quantity);
    const noteWithValidation = validation.valid
      ? parsed.notes || null
      : `[OUT OF OFFICIAL RANGE: ${validation.reason}] ${parsed.notes || ""}`.trim();

    const contribution = await prisma.$transaction(async (tx) => {
      const existing = await tx.contribution.findUnique({
        where: {
          memberId_periodId: {
            memberId: parsed.memberId,
            periodId: targetPeriodId,
          },
        },
      });

      const data = {
        method: parsed.method,
        quantity: parsed.quantity,
        status: "REVIEW" as const,
        isLate: parsed.isLate ?? false,
        submittedAt: new Date(),
        recordedById: session.userId,
        notes: noteWithValidation,
        proofUrl: parsed.proofUrl || null,
      };

      let upserted;
      if (existing) {
        // Conditional update: a concurrent approval wins and this record
        // request cannot overwrite a verified contribution back to REVIEW.
        const claimed = await tx.contribution.updateMany({
          where: {
            id: existing.id,
            status: { in: ["PENDING", "REVIEW"] },
          },
          data,
        });
        if (claimed.count === 0) {
          throw new Error("Contribution for this period is already verified.");
        }
        upserted = await tx.contribution.findUniqueOrThrow({
          where: { id: existing.id },
        });
      } else {
        upserted = await tx.contribution.create({
          data: {
            memberId: parsed.memberId,
            periodId: targetPeriodId,
            ...data,
          },
        });
      }

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "CONTRIBUTION_RECORDED",
          entityType: "Contribution",
          entityId: upserted.id,
          newValue: {
            memberId: parsed.memberId,
            method: parsed.method,
            quantity: parsed.quantity,
            status: "REVIEW",
            validationOk: validation.valid,
            hasProofUrl: Boolean(parsed.proofUrl),
          },
        },
        tx
      );

      return upserted;
    });

    return NextResponse.json(
      {
        contribution,
        validationWarning: validation.valid ? null : validation.reason,
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("already verified")
    ) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return handleApiError(error);
  }
}
