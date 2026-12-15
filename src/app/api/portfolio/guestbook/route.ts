import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-helpers";
import { createRateLimiter } from "@/lib/rate-limit";
import { guestbookSubmitSchema, isSpammyGuestbook } from "@/lib/guestbook";
import { hashIdentifier } from "@/lib/portfolio-analytics";

const checkRateLimit = createRateLimiter({ max: 3, windowMs: 60 * 60 * 1000 });
const MAX_BODY_BYTES = 4 * 1024;
const SUCCESS = { ok: true, message: "Shoutout masuk, lagi nunggu moderasi Owner. Respect." };
function success() {
  return NextResponse.json(SUCCESS, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  try {
    const entries = await prisma.portfolioGuestbook.findMany({
      where: { status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 24,
      select: { id: true, name: true, message: true, createdAt: true },
    });
    return NextResponse.json({ entries }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return handleApiError(error); }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const limit = checkRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Kebanyakan shoutout dari jaringan ini. Coba lagi dalam ${Math.ceil((limit.retryAfterSeconds ?? 60) / 60)} menit.` },
        { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(limit.retryAfterSeconds ?? 60) } }
      );
    }
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Pesan terlalu besar." }, { status: 413, headers: { "Cache-Control": "no-store" } });
    }
    let body: unknown;
    try { body = await req.json(); } catch {
      return NextResponse.json({ error: "Format pesan tidak valid." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    const parsed = guestbookSubmitSchema.parse(body);
    if (parsed.website || isSpammyGuestbook(parsed.name, parsed.message)) return success();
    const existing = await prisma.portfolioGuestbook.findFirst({
      where: {
        name: { equals: parsed.name, mode: "insensitive" },
        message: { equals: parsed.message, mode: "insensitive" },
        status: { in: ["PENDING", "APPROVED"] },
      },
      select: { id: true },
    });
    if (existing) return success();
    await prisma.portfolioGuestbook.create({
      data: {
        name: parsed.name,
        message: parsed.message,
        status: "PENDING",
        ipHash: hashIdentifier(ip, process.env.AUTH_SECRET ?? "guestbook"),
      },
      select: { id: true },
    });
    return success();
  } catch (error) { return handleApiError(error); }
}
