import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { expectedFinancialReversal } from "@/lib/data-integrity";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";

const financialTxSchema = z.object({
  txType: z.enum(["INCOMING", "OUTGOING", "ADJUSTMENT"]),
  amount: z.number().int().refine((n) => n !== 0, "Amount cannot be zero"),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(400),
  publicVisible: z.boolean().optional(),
  reversalOfId: z.string().uuid().optional(),
  idempotencyKey: z.string().trim().min(1).max(160).optional(),
});

export async function GET() {
  try {
    await requireMemberAccessForApi();
    const session = await getSession();
    const isPrivileged = Boolean(session);

    const visibilitySetting = await prisma.systemSetting.findUnique({
      where: { key: "public_financial_visibility" },
    });
    const visibility = visibilitySetting?.value ?? "SUMMARY_ONLY";

    if (!isPrivileged && visibility === "HIDDEN") {
      return NextResponse.json({
        visibility,
        balance: null,
        transactions: [],
      });
    }

    const whereClause = isPrivileged
      ? {}
      : { publicVisible: true, verificationStatus: "VERIFIED" as const };

    const transactions = await prisma.financialTransaction.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        txType: true,
        amount: true,
        category: true,
        description: true,
        verificationStatus: true,
        publicVisible: true,
        reversalOfId: true,
        createdAt: true,
        ...(isPrivileged ? { user: { select: { displayName: true } } } : {}),
      },
    });

    const verifiedAll = await prisma.financialTransaction.findMany({
      where: { verificationStatus: "VERIFIED" },
      select: { txType: true, amount: true },
    });

    const balance = verifiedAll.reduce((acc, t) => {
      if (t.txType === "INCOMING") return acc + t.amount;
      if (t.txType === "OUTGOING") return acc - t.amount;
      return acc + t.amount;
    }, 0);

    return NextResponse.json({
      visibility,
      balance,
      transactions: !isPrivileged && visibility === "SUMMARY_ONLY" ? [] : transactions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER", "BENDAHARA"]);
    const body = await req.json();
    const parsed = financialTxSchema.parse(body);

    if (parsed.txType !== "ADJUSTMENT" && parsed.amount < 0) {
      return NextResponse.json(
        { error: "INCOMING and OUTGOING amounts must be positive." },
        { status: 400 }
      );
    }

    if (parsed.idempotencyKey) {
      const duplicate = await prisma.financialTransaction.findUnique({
        where: { idempotencyKey: parsed.idempotencyKey },
      });
      if (duplicate) {
        return NextResponse.json({
          transaction: duplicate,
          deduplicated: true,
        });
      }
    }

    const txRecord = await prisma.$transaction(async (tx) => {
      if (parsed.reversalOfId) {
        const original = await tx.financialTransaction.findUnique({
          where: { id: parsed.reversalOfId },
        });
        if (!original) throw new Error("REVERSAL_TARGET_NOT_FOUND");
        if (original.verificationStatus !== "VERIFIED") {
          throw new Error("REVERSAL_TARGET_NOT_VERIFIED");
        }

        const existingReversal = await tx.financialTransaction.findUnique({
          where: { reversalOfId: parsed.reversalOfId },
          select: { id: true },
        });
        if (existingReversal) throw new Error("ALREADY_REVERSED");

        const expected = expectedFinancialReversal(original);
        if (
          parsed.txType !== expected.txType ||
          parsed.amount !== expected.amount
        ) {
          throw new Error(
            `REVERSAL_MISMATCH:${expected.txType}:${expected.amount}`
          );
        }
      }

      const created = await tx.financialTransaction.create({
        data: {
          txType: parsed.txType,
          amount: parsed.amount,
          category: parsed.category,
          description: parsed.description,
          verificationStatus: "VERIFIED",
          publicVisible: parsed.publicVisible ?? false,
          reversalOfId: parsed.reversalOfId ?? null,
          idempotencyKey: parsed.idempotencyKey ?? null,
          userId: session.userId,
        },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: `FINANCIAL_${parsed.txType}`,
          entityType: "FinancialTransaction",
          entityId: created.id,
          newValue: {
            txType: parsed.txType,
            amount: parsed.amount,
            category: parsed.category,
          },
          reason: parsed.description,
        },
        tx
      );

      return created;
    });

    return NextResponse.json({ transaction: txRecord }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "REVERSAL_TARGET_NOT_FOUND") {
        return NextResponse.json(
          { error: "Reversal target not found" },
          { status: 404 }
        );
      }
      if (error.message === "REVERSAL_TARGET_NOT_VERIFIED") {
        return NextResponse.json(
          { error: "Only a verified transaction can be reversed." },
          { status: 400 }
        );
      }
      if (error.message === "ALREADY_REVERSED") {
        return NextResponse.json(
          { error: "Transaction has already been reversed." },
          { status: 409 }
        );
      }
      if (error.message.startsWith("REVERSAL_MISMATCH:")) {
        const [, txType, amount] = error.message.split(":");
        return NextResponse.json(
          {
            error: `Reversal must be ${txType} ${amount} to exactly cancel the original transaction.`,
          },
          { status: 400 }
        );
      }
    }
    return handleApiError(error);
  }
}
