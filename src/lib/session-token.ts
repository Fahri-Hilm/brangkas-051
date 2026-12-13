import { SignJWT, jwtVerify } from "jose";

import { getAuthSecret } from "./auth-env";

export type RoleName = "OWNER" | "BENDAHARA";

export interface SessionPayload {
  userId: string;
  username: string;
  displayName: string;
  role: RoleName;
  tokenVersion: number;
}

export interface CurrentSessionUser {
  id: string;
  username: string;
  displayName: string;
  role: RoleName;
  isActive: boolean;
  tokenVersion: number;
}

export const SESSION_DURATION_SECONDS = 60 * 60 * 12;

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getAuthSecret());
}

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.userId !== "string" ||
      typeof payload.username !== "string" ||
      typeof payload.displayName !== "string" ||
      (payload.role !== "OWNER" && payload.role !== "BENDAHARA") ||
      typeof payload.tokenVersion !== "number" ||
      !Number.isInteger(payload.tokenVersion) ||
      payload.tokenVersion < 0
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      username: payload.username,
      displayName: payload.displayName,
      role: payload.role,
      tokenVersion: payload.tokenVersion,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("AUTH_SECRET")) {
      throw error;
    }
    return null;
  }
}

export function isCurrentSession(
  payload: SessionPayload,
  user: CurrentSessionUser | null
): boolean {
  return Boolean(
    user &&
      user.isActive &&
      user.id === payload.userId &&
      user.username === payload.username &&
      user.role === payload.role &&
      user.tokenVersion === payload.tokenVersion
  );
}
