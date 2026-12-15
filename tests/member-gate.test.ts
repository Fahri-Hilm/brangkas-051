import assert from "node:assert/strict";
import test from "node:test";

process.env.AUTH_SECRET =
  process.env.AUTH_SECRET ?? "test-auth-secret-at-least-32-chars-long!!";

import {
  createMemberGateToken,
  decideGateAccess,
  isBrangkasPagePath,
  isGateCookieAuthorized,
  isPortfolioPagePath,
  parseMemberGateSetting,
  safeGateNextPath,
  serializeMemberGateSetting,
  validateNewMemberCode,
  verifyMemberGateToken,
} from "../src/lib/member-gate";
import { createRateLimiter } from "../src/lib/rate-limit";

test("gate setting parse: inactive until OWNER sets a code", () => {
  assert.equal(parseMemberGateSetting(null).active, false);
  assert.equal(parseMemberGateSetting("").active, false);
  assert.equal(parseMemberGateSetting("not-json").active, false);
  assert.equal(
    parseMemberGateSetting(JSON.stringify({ hash: "", version: 1 })).active,
    false
  );
  const active = parseMemberGateSetting(
    serializeMemberGateSetting({
      hash: "$2a$12$examplehashvalue",
      version: 3,
      updatedAt: "2026-12-15T00:00:00.000Z",
    })
  );
  assert.equal(active.active, true);
  assert.equal(active.version, 3);
});

test("new member code validation", () => {
  assert.match(validateNewMemberCode("12345") ?? "", /minimal 6/);
  assert.match(validateNewMemberCode("ada spasi") ?? "", /spasi/);
  assert.equal(validateNewMemberCode("051keluarga"), null);
  assert.equal(validateNewMemberCode("  051keluarga  "), null);
});

test("gate cookie token carries version and rejects tampering", async () => {
  const token = await createMemberGateToken(2, true);
  assert.equal(await verifyMemberGateToken(token), 2);
  assert.equal(await verifyMemberGateToken(`${token}x`), null);
  assert.equal(await verifyMemberGateToken(undefined), null);
  const pass = await createMemberGateToken(0, false);
  assert.equal(await verifyMemberGateToken(pass), 0);
});

test("cookie authorization: rotation revokes old cookies", () => {
  const state = { active: true, version: 2, hash: "h", updatedAt: null };
  assert.equal(isGateCookieAuthorized(2, state), true);
  assert.equal(isGateCookieAuthorized(1, state), false);
  assert.equal(isGateCookieAuthorized(0, state), false);
  assert.equal(isGateCookieAuthorized(null, state), false);
  const inactive = { active: false, version: 0, hash: null, updatedAt: null };
  assert.equal(isGateCookieAuthorized(0, inactive), true);
  assert.equal(isGateCookieAuthorized(null, inactive), false);
});

test("route classification: brangkas gated, portfolio public", () => {
  for (const path of [
    "/brangkas",
    "/members",
    "/members/abc",
    "/contributions",
    "/inventory",
    "/leaderboard",
    "/rules",
    "/showcase",
  ]) {
    assert.equal(isBrangkasPagePath(path), true, path);
    assert.equal(isPortfolioPagePath(path), false, path);
  }
  for (const path of [
    "/",
    "/portofolio",
    "/join",
    "/poster",
    "/akses",
    "/login",
    "/dashboard",
    "/membersx",
  ]) {
    assert.equal(isBrangkasPagePath(path), false, path);
  }
  assert.equal(isPortfolioPagePath("/portofolio"), true);
  assert.equal(isPortfolioPagePath("/join"), true);
  assert.equal(isPortfolioPagePath("/hall-of-fame"), true);
  assert.equal(isBrangkasPagePath("/hall-of-fame"), false);
  assert.equal(isBrangkasPagePath("/members"), true);
});

test("gate decision: rollout, active, admin bypass, api", () => {
  const base = { pathname: "/brangkas", currentVersion: 1 };
  // Inactive gate: pages route through /akses once for a pass cookie,
  // APIs allow so nothing breaks before the OWNER sets a code.
  assert.equal(
    decideGateAccess({ ...base, gateActive: false, cookieVersion: null, hasAdminSession: false }),
    "redirect-to-code"
  );
  assert.equal(
    decideGateAccess({ ...base, gateActive: false, cookieVersion: 0, hasAdminSession: false }),
    "allow"
  );
  assert.equal(
    decideGateAccess({ ...base, gateActive: false, cookieVersion: null, hasAdminSession: false, isApi: true }),
    "allow"
  );
  // Active gate.
  assert.equal(
    decideGateAccess({ ...base, gateActive: true, cookieVersion: 1, hasAdminSession: false }),
    "allow"
  );
  assert.equal(
    decideGateAccess({ ...base, gateActive: true, cookieVersion: null, hasAdminSession: false }),
    "redirect-to-code"
  );
  assert.equal(
    decideGateAccess({ ...base, gateActive: true, cookieVersion: 0, hasAdminSession: false, isApi: true }),
    "unauthorized"
  );
  // OWNER/BENDAHARA session always bypasses.
  assert.equal(
    decideGateAccess({ ...base, gateActive: true, cookieVersion: null, hasAdminSession: true }),
    "allow"
  );
  // Portfolio paths never gated.
  assert.equal(
    decideGateAccess({
      pathname: "/portofolio",
      gateActive: true,
      cookieVersion: null,
      currentVersion: 1,
      hasAdminSession: false,
    }),
    "allow"
  );
});

test("safe next path rejects open redirects", () => {
  assert.equal(safeGateNextPath("/inventory"), "/inventory");
  assert.equal(safeGateNextPath("//evil.example"), "/brangkas");
  assert.equal(safeGateNextPath("https://evil.example"), "/brangkas");
  assert.equal(safeGateNextPath("/akses?next=/brangkas"), "/brangkas");
  assert.equal(safeGateNextPath(null), "/brangkas");
});

test("code attempt rate limiter blocks after 5 tries", () => {
  const check = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 });
  const now = 1_000_000;
  for (let i = 0; i < 5; i += 1) {
    assert.equal(check("member-gate:1.2.3.4", now).allowed, true);
  }
  const blocked = check("member-gate:1.2.3.4", now);
  assert.equal(blocked.allowed, false);
  assert.ok((blocked.retryAfterSeconds ?? 0) > 0);
  // Other IPs unaffected; window expiry resets.
  assert.equal(check("member-gate:5.6.7.8", now).allowed, true);
  assert.equal(check("member-gate:1.2.3.4", now + 16 * 60 * 1000).allowed, true);
});

import {
  isMp3Data,
  parseByteRange,
  validatePortfolioAudioUpload,
} from "../src/lib/portfolio-audio";

test("portfolio audio: MP3 magic bytes and size cap", () => {
  assert.equal(isMp3Data(new Uint8Array([0x49, 0x44, 0x33, 0x04])), true); // ID3
  assert.equal(isMp3Data(new Uint8Array([0xff, 0xfb, 0x90, 0x00])), true); // frame sync
  assert.equal(isMp3Data(new Uint8Array([0x52, 0x49, 0x46, 0x46])), false); // RIFF/WAV
  assert.equal(isMp3Data(new Uint8Array([0xff])), false);
  assert.match(
    validatePortfolioAudioUpload({
      sizeBytes: 8_000_001,
      data: new Uint8Array([0x49, 0x44, 0x33]),
    }) ?? "",
    /maksimal 8 MB/
  );
  assert.equal(
    validatePortfolioAudioUpload({
      sizeBytes: 2_708_500,
      data: new Uint8Array([0x49, 0x44, 0x33]),
    }),
    null
  );
});

test("portfolio audio: HTTP range parsing", () => {
  assert.deepEqual(parseByteRange("bytes=0-99", 1000), { start: 0, end: 99 });
  assert.deepEqual(parseByteRange("bytes=500-", 1000), { start: 500, end: 999 });
  assert.deepEqual(parseByteRange("bytes=-100", 1000), { start: 900, end: 999 });
  assert.deepEqual(parseByteRange("bytes=0-9999", 1000), { start: 0, end: 999 });
  assert.equal(parseByteRange("bytes=1000-", 1000), null);
  assert.equal(parseByteRange("bytes=abc", 1000), null);
  assert.equal(parseByteRange(null, 1000), null);
});
