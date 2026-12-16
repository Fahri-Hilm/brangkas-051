import { detectProofMime, type ProofMimeType } from "./proof-image";

/** ACT videos are YouTube embeds; only the video ID is stored. */
export function parseYouTubeVideoId(input: string): string | null {
  const raw = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^www\.|^m\./, "");
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return idPattern.test(id) ? id : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = url.searchParams.get("v");
    if (v && idPattern.test(v)) return v;
    const match = /^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/.exec(
      url.pathname
    );
    if (match) return match[1];
  }
  return null;
}

export function youTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&enablejsapi=1&cc_load_policy=0`;
}

export const MAX_PORTFOLIO_PHOTO_BYTES = 1_500_000;
export const MAX_PORTFOLIO_MAP_BYTES = 3_000_000;
export const MAX_PORTFOLIO_PHOTOS = 60;
export const MAX_TOTAL_PORTFOLIO_PHOTO_BYTES = 60_000_000;

export type PortfolioImageValidation =
  | { ok: true; mimeType: ProofMimeType }
  | { ok: false; status: 400 | 413 | 415; error: string };

/** Magic-byte image validation shared by BLOODLINE photos + territory map. */
export function validatePortfolioImageUpload(input: {
  size: number;
  bytes: Uint8Array;
  maxBytes: number;
  label: string;
}): PortfolioImageValidation {
  if (!Number.isInteger(input.size) || input.size <= 0) {
    return { ok: false, status: 400, error: `${input.label} kosong.` };
  }
  if (input.size > input.maxBytes) {
    return {
      ok: false,
      status: 413,
      error: `${input.label} maksimal ${(input.maxBytes / 1_000_000).toLocaleString("id-ID")} MB. Kompres dulu.`,
    };
  }
  const mimeType = detectProofMime(input.bytes);
  if (!mimeType) {
    return {
      ok: false,
      status: 415,
      error: `${input.label} harus JPEG, PNG, atau WebP asli.`,
    };
  }
  return { ok: true, mimeType };
}
