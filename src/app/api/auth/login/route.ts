import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  checkLoginRateLimit,
  createSessionToken,
  resetLoginRateLimit,
  verifyPassword,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";

const loginSchema = z.object({
  username: z.string().trim().min(2).max(50),
  password: z.string().min(4).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const body = await req.json();
    const { username, password } = loginSchema.parse(body);

    const rateKey = `${ip}:${username.toLowerCase()}`;
    const limit = checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Try again in ${limit.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    resetLoginRateLimit(rateKey);

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await recordAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user.id,
      newValue: { username: user.username, role: user.role.name },
    });

    const token = await createSessionToken({
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role.name,
    });

    const res = NextResponse.json({
      user: {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role.name,
      },
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
