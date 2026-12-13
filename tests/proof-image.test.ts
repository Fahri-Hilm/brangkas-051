import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_PROOF_BYTES,
  MAX_TOTAL_PROOF_BYTES,
  detectProofMime,
  isProofExpired,
  proofExpiresAt,
  validateProofUpload,
  wouldExceedProofCap,
} from "../src/lib/proof-image";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

test("magic bytes detect jpeg, png, and webp only", () => {
  assert.equal(detectProofMime(JPEG), "image/jpeg");
  assert.equal(detectProofMime(PNG), "image/png");
  assert.equal(detectProofMime(WEBP), "image/webp");
  assert.equal(detectProofMime(new Uint8Array([0x47, 0x49, 0x46, 0x38])), null);
  assert.equal(detectProofMime(new Uint8Array([])), null);
  // RIFF container that is not WebP (e.g. WAV) must not pass.
  const wav = new Uint8Array(WEBP);
  wav[8] = 0x57; wav[9] = 0x41; wav[10] = 0x56; wav[11] = 0x45;
  assert.equal(detectProofMime(wav), null);
});

test("upload validation enforces size and declared-type match", () => {
  assert.deepEqual(
    validateProofUpload({ size: JPEG.length, bytes: JPEG, declaredType: "image/jpg" }),
    { ok: true, mimeType: "image/jpeg" }
  );
  const tooBig = validateProofUpload({
    size: MAX_PROOF_BYTES + 1,
    bytes: JPEG,
    declaredType: "image/jpeg",
  });
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.status, 413);

  const mismatch = validateProofUpload({
    size: PNG.length,
    bytes: PNG,
    declaredType: "image/jpeg",
  });
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.status, 415);

  const renamed = validateProofUpload({
    size: 4,
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]), // %PDF
    declaredType: "image/png",
  });
  assert.equal(renamed.ok, false);
  if (!renamed.ok) assert.equal(renamed.status, 415);

  assert.equal(
    validateProofUpload({ size: 0, bytes: new Uint8Array([]) }).ok,
    false
  );
});

test("retention is 90 days and expiry is inclusive", () => {
  const from = new Date("2026-12-13T00:00:00.000Z");
  const expires = proofExpiresAt(from);
  assert.equal(
    expires.getTime() - from.getTime(),
    90 * 24 * 60 * 60 * 1000
  );
  assert.equal(isProofExpired(expires, new Date(expires.getTime() - 1)), false);
  assert.equal(isProofExpired(expires, expires), true);
});

test("total proof cap accounts for replacement", () => {
  assert.equal(wouldExceedProofCap(0, MAX_PROOF_BYTES), false);
  assert.equal(
    wouldExceedProofCap(MAX_TOTAL_PROOF_BYTES, 1),
    true
  );
  assert.equal(
    wouldExceedProofCap(MAX_TOTAL_PROOF_BYTES, 500_000, 500_000),
    false
  );
  assert.equal(
    wouldExceedProofCap(MAX_TOTAL_PROOF_BYTES, 500_001, 500_000),
    true
  );
});
