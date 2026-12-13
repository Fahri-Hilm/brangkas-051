import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";

const financialTxSchema = z.object({
  txType: z.enum(["INCOMING", "OUTGOING", "ADJUSTMENT"]),
  amount: z.number().int().refine((n) => n !== 0, "Amount cannot be zero"),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(400),
  publicVisible: z.boolean().optional(),
  reversalOfId: z.string().uuid().optional(),
});

export async function GET() {
  try {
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

    const txRecord = await prisma.$transaction(async (tx) => {
      const created = await tx.financialTransaction.create({
        data: {
          txType: parsed.txType,
          amount: parsed.amount,
          category: parsed.category,
          description: parsed.description,
          verificationStatus: "VERIFIED",
          publicVisible: parsed.publicVisible ?? false,
          reversalOfId: parsed.reversalOfId ?? null,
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
    return handleApiError(error);
  }
}
