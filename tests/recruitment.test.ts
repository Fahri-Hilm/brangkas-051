import assert from "node:assert/strict";
import test from "node:test";

import {
  RECRUITMENT_LIMITS,
  joinApplicationSchema,
  recruitmentStatusUpdateSchema,
} from "../src/lib/recruitment";
import { createRateLimiter } from "../src/lib/rate-limit";
import {
  PRODUCTION_PORTAL_URL,
  resolvePortalUrl,
} from "../src/lib/portal-url";

test("join application accepts minimal valid input and trims fields", () => {
  const parsed = joinApplicationSchema.parse({
    icName: "  Rico Valdez  ",
    agreesToRules: true,
  });

  assert.equal(parsed.icName, "Rico Valdez");
  assert.equal(parsed.nickname, undefined);
  assert.equal(parsed.contact, undefined);
  assert.equal(parsed.motivation, undefined);
  assert.equal(parsed.website, "");
});

test("join application turns blank optional fields into undefined", () => {
  const parsed = joinApplicationSchema.parse({
    icName: "Rico Valdez",
    nickname: "   ",
    contact: "",
    motivation: "  Siap konsisten setor tiap minggu.  ",
    agreesToRules: true,
  });

  assert.equal(parsed.nickname, undefined);
  assert.equal(parsed.contact, undefined);
  assert.equal(parsed.motivation, "Siap konsisten setor tiap minggu.");
});

test("join application enforces required name, agreement, and length caps", () => {
  assert.equal(
    joinApplicationSchema.safeParse({ icName: "R", agreesToRules: true })
      .success,
    false
  );
  assert.equal(
    joinApplicationSchema.safeParse({
      icName: "x".repeat(RECRUITMENT_LIMITS.icName + 1),
      agreesToRules: true,
    }).success,
    false
  );
  assert.equal(
    joinApplicationSchema.safeParse({
      icName: "Rico Valdez",
      contact: "x".repeat(RECRUITMENT_LIMITS.contact + 1),
      agreesToRules: true,
    }).success,
    false
  );
  assert.equal(
    joinApplicationSchema.safeParse({
      icName: "Rico Valdez",
      motivation: "x".repeat(RECRUITMENT_LIMITS.motivation + 1),
      agreesToRules: true,
    }).success,
    false
  );
  // Agreement checkbox is mandatory.
  assert.equal(
    joinApplicationSchema.safeParse({
      icName: "Rico Valdez",
      agreesToRules: false,
    }).success,
    false
  );
  assert.equal(
    joinApplicationSchema.safeParse({ icName: "Rico Valdez" }).success,
    false
  );
});

test("join application keeps honeypot value for the API to drop silently", () => {
  const parsed = joinApplicationSchema.parse({
    icName: "Bot Spam",
    agreesToRules: true,
    website: "https://spam.example",
  });

  assert.equal(parsed.website, "https://spam.example");
});

test("recruitment status update only accepts known statuses and uuid ids", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  assert.equal(
    recruitmentStatusUpdateSchema.safeParse({ id, status: "ACCEPTED" })
      .success,
    true
  );
  assert.equal(
    recruitmentStatusUpdateSchema.safeParse({ id, status: "MAYBE" }).success,
    false
  );
  assert.equal(
    recruitmentStatusUpdateSchema.safeParse({
      id: "not-a-uuid",
      status: "PENDING",
    }).success,
    false
  );
});

test("rate limiter allows up to max per window, then blocks with retry", () => {
  const check = createRateLimiter({ max: 3, windowMs: 60_000 });
  const t0 = 1_000_000;

  assert.equal(check("1.2.3.4", t0).allowed, true);
  assert.equal(check("1.2.3.4", t0 + 1).allowed, true);
  assert.equal(check("1.2.3.4", t0 + 2).allowed, true);

  const blocked = check("1.2.3.4", t0 + 3);
  assert.equal(blocked.allowed, false);
  assert.ok((blocked.retryAfterSeconds ?? 0) > 0);

  // Other keys are unaffected; the window resets after it expires.
  assert.equal(check("5.6.7.8", t0 + 3).allowed, true);
  assert.equal(check("1.2.3.4", t0 + 60_001).allowed, true);
});

test("portal URL prefers configured env, then request origin, then production", () => {
  assert.equal(
    resolvePortalUrl({
      appUrl: "https://portal.example.com/some/path",
      siteUrl: "https://site.example.com",
      requestOrigin: "https://request.example.com",
    }),
    "https://portal.example.com"
  );
  assert.equal(
    resolvePortalUrl({
      siteUrl: "https://site.example.com",
      requestOrigin: "https://request.example.com",
    }),
    "https://site.example.com"
  );
  assert.equal(
    resolvePortalUrl({ requestOrigin: "https://request.example.com" }),
    "https://request.example.com"
  );
  assert.equal(resolvePortalUrl({}), PRODUCTION_PORTAL_URL);
  // Local preview origins and garbage never end up in a printed QR.
  assert.equal(
    resolvePortalUrl({ requestOrigin: "http://localhost:3000" }),
    PRODUCTION_PORTAL_URL
  );
  assert.equal(
    resolvePortalUrl({ appUrl: "not a url", requestOrigin: "also bad" }),
    PRODUCTION_PORTAL_URL
  );
});
