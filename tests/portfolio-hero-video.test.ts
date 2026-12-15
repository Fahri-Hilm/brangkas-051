import assert from "node:assert/strict";
import test from "node:test";

import {
  HERO_POSTER_BASE64,
  HERO_VIDEO_BASE64,
} from "../src/lib/portfolio-hero-assets";
import { HERO_POSTER_SRC, HERO_VIDEO_SRC } from "../src/lib/portfolio-defaults";

test("hero background asset is a real MP4 under the web budget", () => {
  const bytes = Buffer.from(HERO_VIDEO_BASE64, "base64");
  assert.equal(bytes.subarray(4, 8).toString("ascii"), "ftyp");
  assert.ok(bytes.length > 500_000, "video should carry real footage");
  assert.ok(bytes.length < 3_000_000, "video stays under 3 MB for mobile");
});

test("hero poster asset is a real WebP", () => {
  const bytes = Buffer.from(HERO_POSTER_BASE64, "base64");
  assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP");
});

test("hero asset routes stay on the default-asset mechanism", () => {
  assert.equal(HERO_VIDEO_SRC, "/api/portfolio/default-asset/hero-video");
  assert.equal(HERO_POSTER_SRC, "/api/portfolio/default-asset/hero-poster");
});
