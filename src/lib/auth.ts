import bcrypt from "bcryptjs";
import { cookies } from "next/headers";

import { prisma } from "./prisma";
import {
  createSessionToken,
  isCurrentSession,
  verifySessionToken,
  type RoleName,
  type SessionPayload,
} from "./session-token";

export { createSessionToken, verifySessionToken };
export type { RoleName, SessionPayload };

export { SESSION_COOKIE_NAME } from "./auth-cookie";
import { SESSION_COOKIE_NAME } from "./auth-cookie";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function verifyPasswordOrDummy(
  password: string,
  hash: string | null | undefined
): Promise<boolean> {
  if (!hash) {
    // Spend comparable bcrypt time so missing/inactive accounts are harder
    // to distinguish from a wrong password by response timing alone.
    await bcrypt.hash(password, 12);
    return false;
  }

  return bcrypt.compare(password, hash);
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      displayName: true,
      isActive: true,
      tokenVersion: true,
      role: { select: { name: true } },
    },
  });

  if (
    !user ||
    !isCurrentSession(payload, {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role.name,
      isActive: user.isActive,
      tokenVersion: user.tokenVersion,
    })
  ) {
    return null;
  }

  return {
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role.name,
    tokenVersion: user.tokenVersion,
  };
}

export async function requireAuth(
  allowedRoles?: RoleName[]
): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new AuthError("Unauthorized", 401);
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    throw new AuthError("Forbidden: insufficient role permissions", 403);
  }
  return session;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Simple in-memory login rate limiter (per IP/username). This is a local
// guardrail only; a multi-dyno deployment still needs a shared limiter.
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_KEYS = 10_000;

function pruneLoginAttempts(now: number): void {
  if (loginAttempts.size < MAX_TRACKED_KEYS) return;

  for (const [key, entry] of loginAttempts) {
    if (now > entry.resetAt) {
      loginAttempts.delete(key);
    }
  }
}

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  pruneLoginAttempts(now);

  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  entry.count += 1;
  return { allowed: true };
}

export function resetLoginRateLimit(key: string): void {
  loginAttempts.delete(key);
}
