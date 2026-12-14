/** Production portal, used when no configured/request origin is usable. */
export const PRODUCTION_PORTAL_URL =
  "https://storage-051-fd7f036af047.herokuapp.com";

function normalizeOrigin(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  try {
    const url = new URL(candidate.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function isLocalOrigin(origin: string): boolean {
  const { hostname } = new URL(origin);
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname.endsWith(".local")
  );
}

/**
 * Resolve the public portal URL (poster QR target), in order:
 * NEXT_PUBLIC_APP_URL -> NEXT_PUBLIC_SITE_URL (existing layout env) ->
 * request origin -> production URL. A localhost request origin is skipped
 * so a poster printed from a local preview never QRs to localhost.
 */
export function resolvePortalUrl(options: {
  appUrl?: string | null;
  siteUrl?: string | null;
  requestOrigin?: string | null;
}): string {
  const configured =
    normalizeOrigin(options.appUrl) ?? normalizeOrigin(options.siteUrl);
  if (configured) return configured;

  const origin = normalizeOrigin(options.requestOrigin);
  if (origin && !isLocalOrigin(origin)) return origin;

  return PRODUCTION_PORTAL_URL;
}
