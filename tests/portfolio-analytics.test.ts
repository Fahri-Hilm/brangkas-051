import assert from "node:assert/strict";
import test from "node:test";

import {
  countryFromHeaders,
  hashIdentifier,
  isTrackedEventType,
  isTrackedPath,
  parseUserAgent,
  referrerLabel,
  screenBucket,
} from "../src/lib/portfolio-analytics";

test("only public portfolio paths and known events are tracked", () => {
  assert.equal(isTrackedPath("/portofolio"), true);
  assert.equal(isTrackedPath("/dashboard"), false);
  assert.equal(isTrackedPath("/members"), false);
  assert.equal(isTrackedEventType("pageview"), true);
  assert.equal(isTrackedEventType("gate_fail"), true);
  assert.equal(isTrackedEventType("whatever"), false);
});

test("identifiers are hashed, never stored raw", () => {
  const hash = hashIdentifier("203.0.113.7", "salt");
  assert.equal(hash.length, 32);
  assert.ok(!hash.includes("203"));
  assert.notEqual(hash, hashIdentifier("203.0.113.7", "other-salt"));
});

test("user agent parses device, browser, os", () => {
  assert.deepEqual(
    parseUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel) Chrome/120 Mobile Safari/537"),
    { device: "HP", browser: "Chrome", os: "Android" }
  );
  assert.deepEqual(
    parseUserAgent("Mozilla/5.0 (Windows NT 10.0) Firefox/121"),
    { device: "Desktop", browser: "Firefox", os: "Windows" }
  );
});

test("referrer reduced to source label", () => {
  assert.equal(referrerLabel("https://discord.com/channels/123"), "Discord");
  assert.equal(referrerLabel(null), "Langsung");
  assert.equal(referrerLabel("not a url"), "Lainnya");
});

test("screen buckets and country header only", () => {
  assert.match(screenBucket(390), /HP/);
  assert.match(screenBucket(1920), /Desktop/);
  assert.equal(countryFromHeaders(new Headers({ "cf-ipcountry": "ID" })), "ID");
  assert.equal(countryFromHeaders(new Headers()), null);
});
