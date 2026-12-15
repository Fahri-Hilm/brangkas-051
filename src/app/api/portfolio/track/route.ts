import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { isTrackedEventType, isTrackedPath } from "@/lib/portfolio-analytics";
import { recordPortfolioEvent } from "@/lib/portfolio-analytics-server";
import { createRateLimiter } from "@/lib/rate-limit";

// Public analytics ingest: generous for real visitors, capped against spam.
const checkTrackRateLimit = createRateLimiter({ max: 120, windowMs: 60_000 });

const trackSchema = z.object({
  type: z.string().max(40),
  path: z.string().max(80),
  sessionId: z.string().min(8).max(80),
  referrer: z.string().max(500).optional().nullable(),
  language: z.string().max(12).optional(),
  screenWidth: z.number().min(0).max(10000).optional(),
});

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!checkTrackRateLimit(`track:${ip}`).allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const parsed = trackSchema.safeParse(await req.json().catch(() => null));
  if (
    !parsed.success ||
    !isTrackedEventType(parsed.data.type) ||
    !isTrackedPath(parsed.data.path) ||
    parsed.data.type === "gate_success" ||
    parsed.data.type === "gate_fail"
  ) {
    // Gate outcomes are recorded server-side only, never trusted from client.
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  await recordPortfolioEvent({
    type: parsed.data.type,
    path: parsed.data.path,
    sessionId: parsed.data.sessionId,
    ip,
    headers: req.headers,
    referrer: parsed.data.referrer,
    language: parsed.data.language,
    screenWidth: parsed.data.screenWidth,
  }).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
