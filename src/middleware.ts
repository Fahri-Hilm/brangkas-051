import { NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE_NAME } from "./lib/auth-cookie";
import {
  MEMBER_GATE_COOKIE_NAME,
  isBrangkasPagePath,
  verifyMemberGateToken,
} from "./lib/member-gate";
import { verifySessionToken } from "./lib/session-token";

/**
 * First layer of the member gate for brangkas pages: a request needs a
 * signed member-gate cookie or a signed OWNER/BENDAHARA session cookie,
 * otherwise it is sent to the code-entry page. This layer cannot read the
 * database, so code-version/rotation and gate-active checks happen again
 * server-side in pages and APIs (member-gate-server.ts). When the gate is
 * still inactive, /akses issues a rollout pass cookie so nobody is locked
 * out before the OWNER sets the first code.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!isBrangkasPagePath(pathname)) return NextResponse.next();

  const [gateVersion, session] = await Promise.all([
    verifyMemberGateToken(request.cookies.get(MEMBER_GATE_COOKIE_NAME)?.value),
    verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value ?? ""),
  ]);

  if (gateVersion !== null || session) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/akses";
  url.search = "";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/brangkas/:path*",
    "/members/:path*",
    "/contributions/:path*",
    "/inventory/:path*",
    "/leaderboard/:path*",
    "/rules/:path*",
    "/hall-of-fame/:path*",
    "/showcase/:path*",
  ],
};
