/**
 * Portfolio theme audio rules. The MP3 is uploaded by the OWNER in the
 * dashboard and stored in PostgreSQL (binary cannot ride the snapshot
 * push). Public streaming is read-only; upload/replace/delete is OWNER.
 */

export const MAX_PORTFOLIO_AUDIO_BYTES = 8_000_000;
export const DEFAULT_PORTFOLIO_AUDIO_TITLE = "051 One of Ours — North";
export const PORTFOLIO_AUDIO_AUTOPLAY_KEY = "brangkas051-autoplay-portfolio";

/**
 * MP3 magic bytes: ID3v2 tag ("ID3") or an MPEG audio frame sync
 * (0xFF followed by 0xFB/0xF3/0xF2). Extension/MIME alone is not trusted.
 */
export function isMp3Data(data: Uint8Array): boolean {
  if (data.length < 3) return false;
  if (data[0] === 0x49 && data[1] === 0x44 && data[2] === 0x33) return true;
  return (
    data[0] === 0xff && (data[1] === 0xfb || data[1] === 0xf3 || data[1] === 0xf2)
  );
}

export function validatePortfolioAudioUpload(input: {
  sizeBytes: number;
  data: Uint8Array;
}): string | null {
  if (input.sizeBytes <= 0) return "File audio kosong.";
  if (input.sizeBytes > MAX_PORTFOLIO_AUDIO_BYTES) {
    return `File audio maksimal ${Math.floor(MAX_PORTFOLIO_AUDIO_BYTES / 1_000_000)} MB.`;
  }
  if (!isMp3Data(input.data)) {
    return "File harus MP3 asli (magic bytes tidak cocok).";
  }
  return null;
}

export interface ByteRange {
  start: number;
  end: number;
}

/** Parse a single HTTP Range header against the total size. */
export function parseByteRange(
  header: string | null,
  totalBytes: number
): ByteRange | null {
  if (!header || totalBytes <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (rawStart === "" && rawEnd === "") return null;

  if (rawStart === "") {
    // Suffix range: last N bytes.
    const suffix = Number(rawEnd);
    if (!Number.isInteger(suffix) || suffix <= 0) return null;
    return { start: Math.max(0, totalBytes - suffix), end: totalBytes - 1 };
  }

  const start = Number(rawStart);
  if (!Number.isInteger(start) || start < 0 || start >= totalBytes) {
    return null;
  }
  const end =
    rawEnd === "" ? totalBytes - 1 : Math.min(Number(rawEnd), totalBytes - 1);
  if (!Number.isInteger(end) || end < start) return null;
  return { start, end };
}
