import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getSession, verifyPasswordOrDummy } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import {
  MEMBER_GATE_COOKIE_NAME,
  createMemberGateToken,
  decideGateAccess,
  normalizeMemberCode,
  verifyMemberGateToken,
} from "@/lib/member-gate";
import {
  getMemberGateState,
  memberGateCookieOptions,
} from "@/lib/member-gate-server";
import { createRateLimiter } from "@/lib/rate-limit";
import { recordPortfolioEvent } from "@/lib/portfolio-analytics-server";

// 5 code attempts per 15 minutes per IP (in-memory guardrail, same caveat
// as the login limiter: per-instance on multi-dyno deployments).
const checkGateRateLimit = createRateLimiter({
  max: 5,
  windowMs: 15 * 60 * 1000,
});

const verifySchema = z.object({
  code: z.string().max(200).optional().default(""),
  remember: z.boolean().optional().default(true),
});

/** Gate status for the portal/code page and client-side guard. */
export async function GET(req: NextRequest) {
  try {
    const [state, session] = await Promise.all([
      getMemberGateState(),
      getSession(),
    ]);
    const cookieVersion = await verifyMemberGateToken(
      req.cookies.get(MEMBER_GATE_COOKIE_NAME)?.value
    );
    const decision = decideGateAccess({
      pathname: "/brangkas",
      gateActive: state.active,
      cookieVersion,
      currentVersion: state.version,
      hasAdminSession: Boolean(session),
      isApi: true,
    });
    return NextResponse.json({
      active: state.active,
      authorized: decision === "allow",
      admin: Boolean(session),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Verify the member code and issue the gate cookie. While the gate is
 * inactive (OWNER has not set a code yet) this issues a rollout pass so
 * nobody is locked out.
 */
export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const parsed = verifySchema.parse(await req.json().catch(() => ({})));
    const state = await getMemberGateState();

    if (!state.active) {
      const token = await createMemberGateToken(0, parsed.remember);
      const res = NextResponse.json({ ok: true, gateActive: false });
      res.cookies.set(
        MEMBER_GATE_COOKIE_NAME,
        token,
        memberGateCookieOptions(parsed.remember)
      );
      return res;
    }

    const limit = checkGateRateLimit(`member-gate:${ip}`);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds ?? 60) },
        }
      );
    }

    const ok = await verifyPasswordOrDummy(
      normalizeMemberCode(parsed.code),
      state.hash
    );
    if (!ok) {
      void recordPortfolioEvent({
        type: "gate_fail",
        path: "/akses",
        sessionId: `gate-${ip}`,
        ip,
        headers: req.headers,
      }).catch(() => undefined);
      return NextResponse.json(
        { error: "Kode salah — akses ditolak." },
        { status: 401 }
      );
    }

    void recordPortfolioEvent({
      type: "gate_success",
      path: "/akses",
      sessionId: `gate-${ip}`,
      ip,
      headers: req.headers,
    }).catch(() => undefined);
    const token = await createMemberGateToken(state.version, parsed.remember);
    const res = NextResponse.json({ ok: true, gateActive: true });
    res.cookies.set(
      MEMBER_GATE_COOKIE_NAME,
      token,
      memberGateCookieOptions(parsed.remember)
    );
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}

/** Lock this device again (clear the gate cookie). */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(MEMBER_GATE_COOKIE_NAME, "", {
    ...memberGateCookieOptions(false),
    maxAge: 0,
  });
  return res;
}
