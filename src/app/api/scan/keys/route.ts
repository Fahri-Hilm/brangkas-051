import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { generateScanApiKey } from "@/lib/vault-scan";

const PRIVILEGED_ROLES = ["OWNER", "BENDAHARA"] as const;
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    await requireAuth([...PRIVILEGED_ROLES]);
    const keys = await prisma.scanApiKey.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        label: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
        createdBy: { select: { displayName: true } },
      },
    });
    return NextResponse.json({ keys }, { headers: NO_STORE });
  } catch (error) {
    return handleApiError(error);
  }
}

const createSchema = z.object({ label: z.string().trim().min(2).max(60) });

/** Plain key is returned exactly once; only its SHA-256 hash is stored. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([...PRIVILEGED_ROLES]);
    const { label } = createSchema.parse(await req.json());
    const { plain, hash } = generateScanApiKey();
    const key = await prisma.scanApiKey.create({
      data: { label, keyHash: hash, createdById: session.userId },
      select: { id: true, label: true, createdAt: true },
    });
    await recordAuditLog({
      actorId: session.userId,
      actorName: session.displayName,
      action: "SCAN_API_KEY_CREATED",
      entityType: "ScanApiKey",
      entityId: key.id,
      newValue: { label },
    });
    return NextResponse.json({ key, apiKey: plain }, { status: 201, headers: NO_STORE });
  } catch (error) {
    return handleApiError(error);
  }
}

const revokeSchema = z.object({ id: z.string().uuid() });

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([...PRIVILEGED_ROLES]);
    const { id } = revokeSchema.parse(await req.json());
    const updated = await prisma.scanApiKey.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Kunci tidak ditemukan atau sudah dicabut." },
        { status: 404, headers: NO_STORE }
      );
    }
    await recordAuditLog({
      actorId: session.userId,
      actorName: session.displayName,
      action: "SCAN_API_KEY_REVOKED",
      entityType: "ScanApiKey",
      entityId: id,
    });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return handleApiError(error);
  }
}
