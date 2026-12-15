import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { applyVaultScan } from "@/lib/vault-scan-service";

const PRIVILEGED_ROLES = ["OWNER", "BENDAHARA"] as const;
const NO_STORE = { "Cache-Control": "no-store" };
const actionSchema = z.object({
  action: z.enum(["apply", "reject"]),
  nameMappings: z.record(z.string().max(80), z.string().trim().min(1).max(80)).optional(),
  zeroMissing: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth([...PRIVILEGED_ROLES]);
    const { id } = await context.params;
    const { action, nameMappings, zeroMissing } = actionSchema.parse(await req.json());

    if (action === "reject") {
      const updated = await prisma.vaultScan.updateMany({
        where: { id, status: "PENDING" },
        data: { status: "REJECTED", appliedById: session.userId, appliedAt: new Date() },
      });
      if (updated.count === 0) {
        return NextResponse.json(
          { error: "Scan tidak ditemukan atau sudah diproses." },
          { status: 409, headers: NO_STORE }
        );
      }
      await recordAuditLog({
        actorId: session.userId,
        actorName: session.displayName,
        action: "VAULT_SCAN_REJECTED",
        entityType: "VaultScan",
        entityId: id,
      });
      return NextResponse.json({ ok: true, status: "REJECTED" }, { headers: NO_STORE });
    }

    try {
      const result = await applyVaultScan(
        id,
        { userId: session.userId, displayName: session.displayName },
        { nameMappings, zeroMissing }
      );
      return NextResponse.json({ ok: true, status: "APPLIED", result }, { headers: NO_STORE });
    } catch (error) {
      if (error instanceof Error && error.message.includes("sudah diproses")) {
        return NextResponse.json({ error: error.message }, { status: 409, headers: NO_STORE });
      }
      throw error;
    }
  } catch (error) {
    return handleApiError(error);
  }
}
