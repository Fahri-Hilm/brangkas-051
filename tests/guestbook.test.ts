import assert from "node:assert/strict";
import test from "node:test";
import { guestbookModerationSchema, guestbookSubmitSchema, isSpammyGuestbook } from "../src/lib/guestbook";
import { PORTFOLIO_COPY, portfolioCopyKeys } from "../src/lib/portfolio-content";

test("guestbook accepts valid shoutout and trims", () => {
  const parsed = guestbookSubmitSchema.parse({ name: "  Rico  ", message: "  Respect buat 051  " });
  assert.equal(parsed.name, "Rico");
  assert.equal(parsed.message, "Respect buat 051");
  assert.equal(parsed.website, "");
});

test("guestbook rejects too short and too long", () => {
  assert.throws(() => guestbookSubmitSchema.parse({ name: "R", message: "respect" }));
  assert.throws(() => guestbookSubmitSchema.parse({ name: "Rico", message: "x".repeat(281) }));
});

test("guestbook anti-spam catches links and floods", () => {
  assert.equal(isSpammyGuestbook("Rico", "cek https://spam.example"), true);
  assert.equal(isSpammyGuestbook("Rico", "visit www.spam.com now"), true);
  assert.equal(isSpammyGuestbook("Rico", "respectttttttttt"), true);
  assert.equal(isSpammyGuestbook("Rico", "Respect buat 051, Jefferson solid"), false);
});

test("guestbook moderation schema only valid status and uuid", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  assert.equal(guestbookModerationSchema.parse({ id, status: "APPROVED" }).status, "APPROVED");
  assert.throws(() => guestbookModerationSchema.parse({ id, status: "HIDDEN" }));
  assert.throws(() => guestbookModerationSchema.parse({ id: "nope", status: "APPROVED" }));
});

test("portfolio copy guestbook and territory zones bilingual complete", () => {
  assert.deepEqual(portfolioCopyKeys(PORTFOLIO_COPY.id), portfolioCopyKeys(PORTFOLIO_COPY.en));
  assert.equal(PORTFOLIO_COPY.id.territory.zones.length, 3);
  assert.deepEqual(PORTFOLIO_COPY.id.territory.zones.map((z) => z.id), ["hq", "glen-park", "jefferson"]);
  assert.ok(PORTFOLIO_COPY.en.guestbook.submit.length > 0);
});
