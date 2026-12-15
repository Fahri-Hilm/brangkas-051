import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { MEMBER_CODE_SETTING_KEY } from "@/lib/member-gate";
import { handleApiError } from "@/lib/api-helpers";

const updateSettingSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
});

const createUserSchema = z.object({
  username: z.string().trim().min(3).max(40),
  displayName: z.string().trim().min(2).max(60),
  password: z.string().min(8).max(128),
  role: z.enum(["BENDAHARA", "OWNER"]),
});

export async function GET() {
  try {
    await requireAuth(["OWNER"]);
    const [settings, users] = await Promise.all([
      prisma.systemSetting.findMany({
        where: { key: { not: MEMBER_CODE_SETTING_KEY } },
        orderBy: { key: "asc" },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          username: true,
          displayName: true,
          isActive: true,
          lastLoginAt: true,
          role: { select: { name: true } },
        },
      }),
    ]);

    return NextResponse.json({ settings, users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = updateSettingSchema.parse(body);

    if (parsed.key === MEMBER_CODE_SETTING_KEY) {
      return NextResponse.json(
        { error: "Kode akses member diatur lewat panel Kode Akses Member." },
        { status: 400 }
      );
    }

    const existing = await prisma.systemSetting.findUnique({
      where: { key: parsed.key },
    });

    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.systemSetting.upsert({
        where: { key: parsed.key },
        update: { value: parsed.value },
        create: { key: parsed.key, value: parsed.value },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "SETTING_UPDATED",
          entityType: "SystemSetting",
          entityId: parsed.key,
          previousValue: existing ? { value: existing.value } : null,
          newValue: { value: parsed.value },
        },
        tx
      );

      return s;
    });

    return NextResponse.json({ setting: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = createUserSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { username: parsed.username },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Username already exists." },
        { status: 409 }
      );
    }

    const role = await prisma.role.findUnique({
      where: { name: parsed.role },
    });
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 400 });
    }

    const passwordHash = await hashPassword(parsed.password);
    const created = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          username: parsed.username,
          displayName: parsed.displayName,
          passwordHash,
          roleId: role.id,
          isActive: true,
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          isActive: true,
          role: { select: { name: true } },
        },
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "ADMIN_ACCOUNT_CREATED",
          entityType: "User",
          entityId: u.id,
          newValue: { username: u.username, role: parsed.role },
        },
        tx
      );

      return u;
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
