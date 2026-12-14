import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-helpers";
import { createRateLimiter } from "@/lib/rate-limit";
import { joinApplicationSchema } from "@/lib/recruitment";

/**
 * Public recruitment intake (POST only — applications are never listed
 * publicly; OWNER/BENDAHARA read them via /api/applications).
 *
 * Abuse guardrails: honeypot field, strict zod length caps, small body
 * cap, and an in-memory per-IP rate limit (5/hour). The limiter is
 * per-process only: on multi-dyno/serverless each instance counts
 * separately, so it slows casual spam rather than enforcing a hard quota.
 */
const checkJoinRateLimit = createRateLimiter({
  max: 5,
  windowMs: 60 * 60 * 1000,
});

const MAX_BODY_BYTES = 8 * 1024;

const SUCCESS_BODY = {
  ok: true,
  message:
    "Lamaran prospek diterima. Pengurus 051 akan meninjaunya — pantau kontak yang kamu cantumkan.",
};

function successResponse() {
  return NextResponse.json(SUCCESS_BODY, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const limit = checkJoinRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak lamaran dari jaringan ini. Coba lagi dalam ${Math.ceil(
            (limit.retryAfterSeconds ?? 60) / 60
          )} menit.`,
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(limit.retryAfterSeconds ?? 60),
          },
        }
      );
    }

    const contentLength = Number(req.headers.get("content-length") ?? 0);
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Isi lamaran terlalu besar." },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Format lamaran tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const parsed = joinApplicationSchema.parse(body);

    // Honeypot filled = bot. Pretend success, store nothing.
    if (parsed.website) {
      return successResponse();
    }

    // Same IC name already awaiting a decision: answer identically without
    // creating a duplicate (and without revealing that one exists).
    const existing = await prisma.recruitmentApplication.findFirst({
      where: {
        icName: { equals: parsed.icName, mode: "insensitive" },
        status: { in: ["PENDING", "REVIEWED"] },
      },
      select: { id: true },
    });
    if (existing) {
      return successResponse();
    }

    await prisma.recruitmentApplication.create({
      data: {
        icName: parsed.icName,
        nickname: parsed.nickname ?? null,
        contact: parsed.contact ?? null,
        motivation: parsed.motivation ?? null,
        status: "PENDING",
      },
      select: { id: true },
    });

    // No application data is echoed back to the public caller.
    return successResponse();
  } catch (error) {
    return handleApiError(error);
  }
}
