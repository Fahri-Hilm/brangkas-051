import { createHash } from "node:crypto";

/**
 * Privacy-conscious portfolio analytics helpers.
 * Raw IPs and raw session ids are never stored: both are salted SHA-256
 * hashes. No code values, names, or fingerprints are collected.
 */

export {
  TRACKED_EVENT_TYPES,
  TRACKED_PATHS,
  type TrackedEventType,
} from "./portfolio-analytics-shared";
import {
  TRACKED_EVENT_TYPES,
  TRACKED_PATHS,
  type TrackedEventType,
} from "./portfolio-analytics-shared";

export function isTrackedPath(path: unknown): path is string {
  return typeof path === "string" && (TRACKED_PATHS as readonly string[]).includes(path);
}

export function isTrackedEventType(type: unknown): type is TrackedEventType {
  return (
    typeof type === "string" &&
    (TRACKED_EVENT_TYPES as readonly string[]).includes(type)
  );
}

export function hashIdentifier(value: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${value}`).digest("hex").slice(0, 32);
}

export function parseUserAgent(ua: string): {
  device: string;
  browser: string;
  os: string;
} {
  const s = ua || "";
  const device = /iPad|Tablet/i.test(s)
    ? "Tablet"
    : /Mobi|Android|iPhone/i.test(s)
      ? "HP"
      : "Desktop";
  const browser = /Edg\//i.test(s)
    ? "Edge"
    : /OPR\/|Opera/i.test(s)
      ? "Opera"
      : /Firefox\//i.test(s)
        ? "Firefox"
        : /Chrome\//i.test(s)
          ? "Chrome"
          : /Safari\//i.test(s)
            ? "Safari"
            : "Lainnya";
  const os = /Windows/i.test(s)
    ? "Windows"
    : /Android/i.test(s)
      ? "Android"
      : /iPhone|iPad|iOS/i.test(s)
        ? "iOS"
        : /Mac OS X|Macintosh/i.test(s)
          ? "macOS"
          : /Linux/i.test(s)
            ? "Linux"
            : "Lainnya";
  return { device, browser, os };
}

/** Referrer reduced to a friendly source label; full URLs never stored. */
export function referrerLabel(referrer: string | null | undefined): string {
  if (!referrer) return "Langsung";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (host.includes("discord")) return "Discord";
    if (host.includes("google")) return "Google";
    if (host.includes("instagram")) return "Instagram";
    if (host.includes("facebook") || host === "fb.com") return "Facebook";
    if (host.includes("tiktok")) return "TikTok";
    if (host.includes("youtube")) return "YouTube";
    if (host.includes("herokuapp")) return "Internal";
    return host.slice(0, 60);
  } catch {
    return "Lainnya";
  }
}

export function screenBucket(width: unknown): string {
  const w = typeof width === "number" ? width : Number(width);
  if (!Number.isFinite(w) || w <= 0) return "Tidak diketahui";
  if (w < 480) return "HP kecil (<480)";
  if (w < 768) return "HP (480-767)";
  if (w < 1024) return "Tablet (768-1023)";
  if (w < 1440) return "Laptop (1024-1439)";
  return "Desktop besar (1440+)";
}

export function languageLabel(value: unknown): string {
  if (typeof value !== "string") return "-";
  const clean = value.trim().slice(0, 12);
  return /^[a-zA-Z-]+$/.test(clean) ? clean : "-";
}

/** Country only from platform headers; never guessed. */
export function countryFromHeaders(headers: Headers): string | null {
  const value =
    headers.get("cf-ipcountry") ||
    headers.get("x-vercel-ip-country") ||
    headers.get("x-country-code");
  if (!value || !/^[A-Za-z]{2}$/.test(value) || value.toUpperCase() === "XX") {
    return null;
  }
  return value.toUpperCase();
}

export const ANALYTICS_RETENTION_DAYS = 90;
