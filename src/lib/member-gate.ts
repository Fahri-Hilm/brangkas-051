import { SignJWT, jwtVerify } from "jose";

import { getAuthSecret } from "./auth-env";

/**
 * Member access-code gate for the Brangkas web area.
 *
 * The portal (`/`) offers MEMBER (code-gated treasury web) and PORTOFOLIO
 * (public). The code itself is set/rotated by the OWNER only and stored
 * bcrypt-hashed in SystemSetting (`member_access_code`) as JSON
 * `{ hash, version, updatedAt }`. Every rotation bumps `version`, which
 * invalidates previously issued gate cookies.
 *
 * Safe rollout: until the OWNER sets the first code the gate is INACTIVE
 * and member pages stay reachable (with a setup notice), so deploying this
 * feature can never lock everyone out.
 */

export const MEMBER_GATE_COOKIE_NAME = "brangkas_051_member";
export const MEMBER_CODE_SETTING_KEY = "member_access_code";
export const MEMBER_CODE_MIN_LENGTH = 6;
export const MEMBER_CODE_MAX_LENGTH = 64;
/** Remember-device cookie lifetime; without it the cookie lasts 12 hours. */
export const MEMBER_GATE_REMEMBER_SECONDS = 60 * 60 * 24 * 30;
export const MEMBER_GATE_SESSION_SECONDS = 60 * 60 * 12;

export interface MemberGateState {
  active: boolean;
  version: number;
  hash: string | null;
  updatedAt: string | null;
}

export const INACTIVE_MEMBER_GATE: MemberGateState = {
  active: false,
  version: 0,
  hash: null,
  updatedAt: null,
};

/** Parse the stored setting value; anything malformed means inactive. */
export function parseMemberGateSetting(
  value: string | null | undefined
): MemberGateState {
  if (!value) return INACTIVE_MEMBER_GATE;
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    if (
      typeof parsed.hash !== "string" ||
      parsed.hash.length === 0 ||
      typeof parsed.version !== "number" ||
      !Number.isInteger(parsed.version) ||
      parsed.version < 1
    ) {
      return INACTIVE_MEMBER_GATE;
    }
    return {
      active: true,
      version: parsed.version,
      hash: parsed.hash,
      updatedAt:
        typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return INACTIVE_MEMBER_GATE;
  }
}

export function serializeMemberGateSetting(state: {
  hash: string;
  version: number;
  updatedAt: string;
}): string {
  return JSON.stringify(state);
}

/** Validate a candidate code the OWNER wants to set. Returns error or null. */
export function validateNewMemberCode(code: unknown): string | null {
  if (typeof code !== "string") return "Kode akses wajib diisi.";
  const trimmed = code.trim();
  if (trimmed.length < MEMBER_CODE_MIN_LENGTH) {
    return `Kode akses minimal ${MEMBER_CODE_MIN_LENGTH} karakter.`;
  }
  if (trimmed.length > MEMBER_CODE_MAX_LENGTH) {
    return `Kode akses maksimal ${MEMBER_CODE_MAX_LENGTH} karakter.`;
  }
  if (/\s/.test(trimmed)) return "Kode akses tidak boleh mengandung spasi.";
  return null;
}

export function normalizeMemberCode(code: string): string {
  return code.trim();
}

// --- Gate cookie token (signed, httpOnly; carries only the code version) ---

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getAuthSecret());
}

export async function createMemberGateToken(
  version: number,
  remember: boolean
): Promise<string> {
  const seconds = remember
    ? MEMBER_GATE_REMEMBER_SECONDS
    : MEMBER_GATE_SESSION_SECONDS;
  return new SignJWT({ gate: "member", v: version })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${seconds}s`)
    .sign(getSecretKey());
}

/** Returns the code version embedded in the token, or null if invalid. */
export async function verifyMemberGateToken(
  token: string | undefined | null
): Promise<number | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      payload.gate !== "member" ||
      typeof payload.v !== "number" ||
      !Number.isInteger(payload.v) ||
      payload.v < 0
    ) {
      return null;
    }
    return payload.v;
  } catch (error) {
    if (error instanceof Error && error.message.includes("AUTH_SECRET")) {
      throw error;
    }
    return null;
  }
}

/**
 * A gate cookie authorizes only when the gate is inactive (rollout pass,
 * version 0) or the cookie version matches the current code version.
 */
export function isGateCookieAuthorized(
  cookieVersion: number | null,
  state: MemberGateState
): boolean {
  if (!state.active) return cookieVersion !== null;
  return cookieVersion === state.version;
}

// --- Route classification ---

/** Brangkas-web pages behind the member code. */
export const BRANGKAS_PAGE_PREFIXES = [
  "/brangkas",
  "/members",
  "/contributions",
  "/inventory",
  "/leaderboard",
  "/rules",
  // Showcase names top contributors per member: member area too.
  "/showcase",
] as const;

/** Public portfolio pages (recruitment), never code-gated. */
export const PORTFOLIO_PAGE_PREFIXES = [
  "/portofolio",
  // Hall of Fame is public portfolio again (owner decision); its buttons
  // into the personnel directory still pass the member gate.
  "/hall-of-fame",
  "/join",
  "/poster",
  "/act",
] as const;

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isBrangkasPagePath(pathname: string): boolean {
  return matchesPrefix(pathname, BRANGKAS_PAGE_PREFIXES);
}

export function isPortfolioPagePath(pathname: string): boolean {
  return matchesPrefix(pathname, PORTFOLIO_PAGE_PREFIXES);
}

/**
 * Pages where the portfolio theme song keeps playing. Wider than the
 * public portfolio: Showcase is member-gated, but it is a
 * portfolio-adjacent tab, so the song must not stop there.
 * Gate classification above is unaffected.
 *
 * Exception (owner decision): the ACT tab is silent — entering ACT
 * pauses the song immediately (not only while a video plays), and
 * switching to any other portfolio tab resumes it from the same
 * position.
 */
export const PORTFOLIO_AUDIO_PAGE_PREFIXES = [
  ...PORTFOLIO_PAGE_PREFIXES,
  "/showcase",
] as const;

export const PORTFOLIO_AUDIO_SILENT_PREFIXES = [
  "/portofolio/act",
  "/act",
] as const;

export function isPortfolioAudioPath(pathname: string): boolean {
  if (matchesPrefix(pathname, PORTFOLIO_AUDIO_SILENT_PREFIXES)) return false;
  return matchesPrefix(pathname, PORTFOLIO_AUDIO_PAGE_PREFIXES);
}

export type GateDecision = "allow" | "redirect-to-code" | "unauthorized";

/**
 * Pure access decision, shared by middleware/pages/APIs and unit tests.
 * Authenticated OWNER/BENDAHARA always bypass the member gate.
 */
export function decideGateAccess(options: {
  pathname: string;
  gateActive: boolean;
  cookieVersion: number | null;
  currentVersion: number;
  hasAdminSession: boolean;
  isApi?: boolean;
}): GateDecision {
  if (!isBrangkasPagePath(options.pathname) && !options.isApi) return "allow";
  if (options.hasAdminSession) return "allow";
  if (!options.gateActive) {
    // Rollout: gate inactive. Pages still route through /akses once so a
    // pass cookie exists for middleware; APIs simply allow.
    if (options.isApi) return "allow";
    return options.cookieVersion !== null ? "allow" : "redirect-to-code";
  }
  if (options.cookieVersion === options.currentVersion) return "allow";
  return options.isApi ? "unauthorized" : "redirect-to-code";
}

/** Only allow same-site relative redirect targets after code entry. */
export function safeGateNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/brangkas";
  }
  if (next.startsWith("/akses") || next.startsWith("/api/")) {
    return "/brangkas";
  }
  return next;
}
