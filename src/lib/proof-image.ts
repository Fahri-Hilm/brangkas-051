/**
 * Proof-image limits for storage inside Heroku PostgreSQL (essential-0,
 * 1 GB total). The browser compresses before upload; these constants are
 * the server-side hard limits that cannot be bypassed by a manual request.
 */
export const MAX_PROOF_BYTES = 1_000_000;
export const PROOF_RETENTION_DAYS = 90;
export const MAX_TOTAL_PROOF_BYTES = 700_000_000;

export type ProofMimeType = "image/jpeg" | "image/png" | "image/webp";

/** Detect image type from magic bytes; never trust the declared type. */
export function detectProofMime(
  bytes: Uint8Array
): ProofMimeType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "image/webp";
  }
  return null;
}

function normalizeDeclaredType(
  declaredType: string | null | undefined
): ProofMimeType | null {
  const value = (declaredType ?? "").trim().toLowerCase().split(";")[0];
  if (value === "image/jpeg" || value === "image/jpg") return "image/jpeg";
  if (value === "image/png") return "image/png";
  if (value === "image/webp") return "image/webp";
  return null;
}

export type ProofValidation =
  | { ok: true; mimeType: ProofMimeType }
  | { ok: false; status: 400 | 413 | 415; error: string };

export function validateProofUpload(input: {
  size: number;
  bytes: Uint8Array;
  declaredType?: string | null;
}): ProofValidation {
  if (!Number.isInteger(input.size) || input.size <= 0) {
    return { ok: false, status: 400, error: "Proof file is empty." };
  }
  if (input.size > MAX_PROOF_BYTES) {
    return {
      ok: false,
      status: 413,
      error: `Proof image exceeds the ${MAX_PROOF_BYTES.toLocaleString("id-ID")} byte limit. Compress it first.`,
    };
  }
  const mimeType = detectProofMime(input.bytes);
  if (!mimeType) {
    return {
      ok: false,
      status: 415,
      error: "Proof must be a JPEG, PNG, or WebP image.",
    };
  }
  const declared = normalizeDeclaredType(input.declaredType);
  if (input.declaredType && declared !== mimeType) {
    return {
      ok: false,
      status: 415,
      error: "Declared proof type does not match the file contents.",
    };
  }
  return { ok: true, mimeType };
}

export function proofExpiresAt(from: Date = new Date()): Date {
  return new Date(
    from.getTime() + PROOF_RETENTION_DAYS * 24 * 60 * 60 * 1000
  );
}

export function isProofExpired(
  expiresAt: Date,
  now: Date = new Date()
): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function wouldExceedProofCap(
  currentTotalBytes: number,
  incomingBytes: number,
  replacingBytes: number = 0
): boolean {
  const next =
    Math.max(0, currentTotalBytes) -
    Math.max(0, replacingBytes) +
    Math.max(0, incomingBytes);
  return next > MAX_TOTAL_PROOF_BYTES;
}

export function proofFilename(mimeType: string): string {
  if (mimeType === "image/png") return "proof.png";
  if (mimeType === "image/webp") return "proof.webp";
  return "proof.jpg";
}
