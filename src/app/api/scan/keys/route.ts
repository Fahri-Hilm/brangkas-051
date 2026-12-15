import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { generateScanApiKey } from "@/lib/vault-scan";
import {
  isScanAutoApplyGloballyEnabled,
  SCAN_AUTO_APPLY_SETTING,
} from "@/lib/vault-scan-service";

const PRIVILEGED_ROLES = ["OWNER", "BENDAHARA"] as const;
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    await requireAuth([...PRIVILEGED_ROLES]);
    const globalAutoApply = await isScanAutoApplyGloballyEnabled();
    const keys = await prisma.scanApiKey.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        label: true,
        lastUsedAt: true,
        revokedAt: true,
        autoApply: true,
        createdAt: true,
        createdBy: { select: { displayName: true } },
      },
    });
    return NextResponse.json({ keys, globalAutoApply }, { headers: NO_STORE });
  } catch (error) {
    return handleApiError(error);
  }
}

const createSchema = z.object({
  label: z.string().trim().min(2).max(60),
  autoApply: z.boolean().optional(),
});

/** Plain key is returned exactly once; only its SHA-256 hash is stored. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([...PRIVILEGED_ROLES]);
    const { label, autoApply } = createSchema.parse(await req.json());
    const { plain, hash } = generateScanApiKey();
    const key = await prisma.scanApiKey.create({
      data: { label, keyHash: hash, createdById: session.userId, autoApply: autoApply ?? false },
      select: { id: true, label: true, autoApply: true, createdAt: true },
    });
    await recordAuditLog({
      actorId: session.userId,
      actorName: session.displayName,
      action: "SCAN_API_KEY_CREATED",
      entityType: "ScanApiKey",
      entityId: key.id,
      newValue: { label, autoApply: autoApply ?? false },
    });
    return NextResponse.json({ key, apiKey: plain }, { status: 201, headers: NO_STORE });
  } catch (error) {
    return handleApiError(error);
  }
}

const patchSchema = z.union([
  z.object({ globalAutoApply: z.boolean() }),
  z.object({ id: z.string().uuid(), autoApply: z.boolean() }),
  z.object({ id: z.string().uuid() }),
]);

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([...PRIVILEGED_ROLES]);
    const body = patchSchema.parse(await req.json());
    if ("globalAutoApply" in body) {
      await prisma.$transaction(async (tx) => {
        await tx.systemSetting.upsert({
          where: { key: SCAN_AUTO_APPLY_SETTING },
          update: { value: body.globalAutoApply ? "1" : "0" },
          create: { key: SCAN_AUTO_APPLY_SETTING, value: body.globalAutoApply ? "1" : "0" },
        });
        await recordAuditLog(
          {
            actorId: session.userId,
            actorName: session.displayName,
            action: "SCAN_AUTO_APPLY_GLOBAL_TOGGLED",
            entityType: "SystemSetting",
            entityId: SCAN_AUTO_APPLY_SETTING,
            newValue: { globalAutoApply: body.globalAutoApply },
          },
          tx
        );
      });
      return NextResponse.json(
        { ok: true, globalAutoApply: body.globalAutoApply },
        { headers: NO_STORE }
      );
    }
    const { id } = body;
    if ("autoApply" in body) {
      const updated = await prisma.scanApiKey.updateMany({
        where: { id, revokedAt: null },
        data: { autoApply: body.autoApply },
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
        action: "SCAN_API_KEY_AUTO_APPLY_TOGGLED",
        entityType: "ScanApiKey",
        entityId: id,
        newValue: { autoApply: body.autoApply },
      });
      return NextResponse.json({ ok: true, autoApply: body.autoApply }, { headers: NO_STORE });
    }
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
