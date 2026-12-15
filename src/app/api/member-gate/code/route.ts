import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { hashPassword, requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { recordAuditLog } from "@/lib/audit";
import {
  MEMBER_CODE_SETTING_KEY,
  normalizeMemberCode,
  serializeMemberGateSetting,
  validateNewMemberCode,
} from "@/lib/member-gate";
import { getMemberGateState } from "@/lib/member-gate-server";
import { prisma } from "@/lib/prisma";

const setCodeSchema = z.object({
  code: z.string(),
  confirmCode: z.string(),
});

/**
 * OWNER-only member-code management. Bendahara cannot read or change the
 * code; the hash is never returned to any client.
 */
export async function GET() {
  try {
    await requireAuth(["OWNER"]);
    const state = await getMemberGateState();
    return NextResponse.json({
      active: state.active,
      version: state.version,
      updatedAt: state.updatedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Set or rotate the code. Rotation bumps the version, revoking cookies. */
export async function PUT(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const parsed = setCodeSchema.parse(await req.json());

    const validationError = validateNewMemberCode(parsed.code);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }
    if (normalizeMemberCode(parsed.code) !== normalizeMemberCode(parsed.confirmCode)) {
      return NextResponse.json(
        { error: "Konfirmasi kode tidak sama." },
        { status: 400 }
      );
    }

    const current = await getMemberGateState();
    const version = current.version + 1;
    const updatedAt = new Date().toISOString();
    const hash = await hashPassword(normalizeMemberCode(parsed.code));
    const value = serializeMemberGateSetting({ hash, version, updatedAt });

    await prisma.$transaction(async (tx) => {
      await tx.systemSetting.upsert({
        where: { key: MEMBER_CODE_SETTING_KEY },
        update: { value },
        create: {
          key: MEMBER_CODE_SETTING_KEY,
          value,
          description: "Kode akses member (hash, diatur Owner)",
        },
      });
      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: current.active
            ? "MEMBER_CODE_ROTATED"
            : "MEMBER_CODE_SET",
          entityType: "SystemSetting",
          entityId: MEMBER_CODE_SETTING_KEY,
          // Never log the code or its hash.
          previousValue: { active: current.active, version: current.version },
          newValue: { active: true, version },
        },
        tx
      );
    });

    return NextResponse.json({ active: true, version, updatedAt });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Deactivate the gate (member pages open again until a new code is set). */
export async function DELETE() {
  try {
    const session = await requireAuth(["OWNER"]);
    const current = await getMemberGateState();

    await prisma.$transaction(async (tx) => {
      await tx.systemSetting.deleteMany({
        where: { key: MEMBER_CODE_SETTING_KEY },
      });
      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "MEMBER_CODE_DEACTIVATED",
          entityType: "SystemSetting",
          entityId: MEMBER_CODE_SETTING_KEY,
          previousValue: { active: current.active, version: current.version },
          newValue: { active: false, version: 0 },
        },
        tx
      );
    });

    return NextResponse.json({ active: false, version: 0, updatedAt: null });
  } catch (error) {
    return handleApiError(error);
  }
}
