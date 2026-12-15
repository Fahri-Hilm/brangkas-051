import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AuthError, getSession } from "./auth";
import {
  MEMBER_CODE_SETTING_KEY,
  MEMBER_GATE_COOKIE_NAME,
  decideGateAccess,
  parseMemberGateSetting,
  verifyMemberGateToken,
  type MemberGateState,
} from "./member-gate";
import { prisma } from "./prisma";

/** Current gate state from SystemSetting; inactive until OWNER sets a code. */
export async function getMemberGateState(): Promise<MemberGateState> {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: MEMBER_CODE_SETTING_KEY },
    select: { value: true },
  });
  return parseMemberGateSetting(setting?.value);
}

async function currentCookieVersion(): Promise<number | null> {
  const cookieStore = await cookies();
  return verifyMemberGateToken(
    cookieStore.get(MEMBER_GATE_COOKIE_NAME)?.value
  );
}

/**
 * Full server-side check (DB-backed version). Authenticated OWNER/BENDAHARA
 * bypass; inactive gate allows everyone (safe rollout).
 */
export async function hasMemberAccess(): Promise<boolean> {
  const [state, cookieVersion, session] = await Promise.all([
    getMemberGateState(),
    currentCookieVersion(),
    getSession(),
  ]);
  return (
    decideGateAccess({
      pathname: "/brangkas",
      gateActive: state.active,
      cookieVersion,
      currentVersion: state.version,
      hasAdminSession: Boolean(session),
      isApi: true,
    }) === "allow"
  );
}

/** For server-component brangkas pages: redirect to code entry when needed. */
export async function enforceMemberGatePage(nextPath: string): Promise<void> {
  const [state, cookieVersion, session] = await Promise.all([
    getMemberGateState(),
    currentCookieVersion(),
    getSession(),
  ]);
  const decision = decideGateAccess({
    pathname: nextPath,
    gateActive: state.active,
    cookieVersion,
    currentVersion: state.version,
    hasAdminSession: Boolean(session),
  });
  if (decision !== "allow") {
    redirect(`/akses?next=${encodeURIComponent(nextPath)}`);
  }
}

/** For API routes exposing brangkas data to non-admin callers. */
export async function requireMemberAccessForApi(): Promise<void> {
  if (!(await hasMemberAccess())) {
    throw new AuthError(
      "Kode akses member diperlukan untuk membuka data brangkas.",
      401
    );
  }
}

export function memberGateCookieOptions(remember: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12,
  };
}
