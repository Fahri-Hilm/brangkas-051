import assert from "node:assert/strict";
import test from "node:test";

import {
  PORTFOLIO_COPY,
  portfolioCopyKeys,
} from "../src/lib/portfolio-content";
import {
  MAX_PORTFOLIO_MAP_BYTES,
  MAX_PORTFOLIO_PHOTOS,
  MAX_PORTFOLIO_PHOTO_BYTES,
  MAX_TOTAL_PORTFOLIO_PHOTO_BYTES,
  parseYouTubeVideoId,
  validatePortfolioImageUpload,
  youTubeEmbedUrl,
} from "../src/lib/portfolio-media";
import { isOgRank, rankDisplayLabel } from "../src/lib/rank-labels";

const VIDEO_ID = "dQw4w9WgXcQ";

test("parseYouTubeVideoId accepts watch, youtu.be, shorts, embed, live, raw ID", () => {
  assert.equal(
    parseYouTubeVideoId(`https://www.youtube.com/watch?v=${VIDEO_ID}`),
    VIDEO_ID
  );
  assert.equal(
    parseYouTubeVideoId(`https://www.youtube.com/watch?v=${VIDEO_ID}&t=42s`),
    VIDEO_ID
  );
  assert.equal(
    parseYouTubeVideoId(`https://m.youtube.com/watch?v=${VIDEO_ID}`),
    VIDEO_ID
  );
  assert.equal(parseYouTubeVideoId(`https://youtu.be/${VIDEO_ID}`), VIDEO_ID);
  assert.equal(
    parseYouTubeVideoId(`https://youtu.be/${VIDEO_ID}?si=abc123`),
    VIDEO_ID
  );
  assert.equal(
    parseYouTubeVideoId(`https://www.youtube.com/shorts/${VIDEO_ID}`),
    VIDEO_ID
  );
  assert.equal(
    parseYouTubeVideoId(`https://www.youtube.com/embed/${VIDEO_ID}`),
    VIDEO_ID
  );
  assert.equal(
    parseYouTubeVideoId(
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?rel=0&enablejsapi=1`
    ),
    VIDEO_ID
  );
  assert.equal(
    parseYouTubeVideoId(`https://www.youtube.com/live/${VIDEO_ID}`),
    VIDEO_ID
  );
  assert.equal(parseYouTubeVideoId(VIDEO_ID), VIDEO_ID);
  assert.equal(parseYouTubeVideoId(`  ${VIDEO_ID}  `), VIDEO_ID);
});

test("parseYouTubeVideoId rejects invalid hosts and malformed input", () => {
  assert.equal(
    parseYouTubeVideoId(`https://evil-youtube.com/watch?v=${VIDEO_ID}`),
    null
  );
  assert.equal(
    parseYouTubeVideoId(`https://youtube.com.evil.example/watch?v=${VIDEO_ID}`),
    null
  );
  assert.equal(parseYouTubeVideoId(`https://vimeo.com/${VIDEO_ID}`), null);
  assert.equal(parseYouTubeVideoId("not a url"), null);
  assert.equal(parseYouTubeVideoId(""), null);
  assert.equal(parseYouTubeVideoId("short"), null);
  assert.equal(parseYouTubeVideoId("https://www.youtube.com/watch?v=short"), null);
  assert.equal(parseYouTubeVideoId("https://youtu.be/"), null);
  assert.equal(
    parseYouTubeVideoId(`javascript:alert("${VIDEO_ID}")`),
    null
  );
});

test("youTubeEmbedUrl uses the nocookie host with subtitles off", () => {
  assert.equal(
    youTubeEmbedUrl(VIDEO_ID),
    `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?rel=0&enablejsapi=1&cc_load_policy=0`
  );
});

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

test("validatePortfolioImageUpload accepts real JPEG, PNG, and WebP magic bytes", () => {
  assert.deepEqual(
    validatePortfolioImageUpload({
      size: JPEG.length,
      bytes: JPEG,
      maxBytes: MAX_PORTFOLIO_PHOTO_BYTES,
      label: "Foto",
    }),
    { ok: true, mimeType: "image/jpeg" }
  );
  assert.deepEqual(
    validatePortfolioImageUpload({
      size: PNG.length,
      bytes: PNG,
      maxBytes: MAX_PORTFOLIO_MAP_BYTES,
      label: "Peta",
    }),
    { ok: true, mimeType: "image/png" }
  );
  assert.deepEqual(
    validatePortfolioImageUpload({
      size: WEBP.length,
      bytes: WEBP,
      maxBytes: MAX_PORTFOLIO_PHOTO_BYTES,
      label: "Foto",
    }),
    { ok: true, mimeType: "image/webp" }
  );
});

test("validatePortfolioImageUpload rejects fake images, empty, and over-cap uploads", () => {
  const fake = validatePortfolioImageUpload({
    size: 4,
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]), // %PDF
    maxBytes: MAX_PORTFOLIO_PHOTO_BYTES,
    label: "Foto",
  });
  assert.equal(fake.ok, false);
  if (!fake.ok) assert.equal(fake.status, 415);

  const gif = validatePortfolioImageUpload({
    size: 4,
    bytes: new Uint8Array([0x47, 0x49, 0x46, 0x38]), // GIF8
    maxBytes: MAX_PORTFOLIO_PHOTO_BYTES,
    label: "Foto",
  });
  assert.equal(gif.ok, false);
  if (!gif.ok) assert.equal(gif.status, 415);

  const empty = validatePortfolioImageUpload({
    size: 0,
    bytes: new Uint8Array([]),
    maxBytes: MAX_PORTFOLIO_PHOTO_BYTES,
    label: "Foto",
  });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.status, 400);

  const tooBigPhoto = validatePortfolioImageUpload({
    size: MAX_PORTFOLIO_PHOTO_BYTES + 1,
    bytes: JPEG,
    maxBytes: MAX_PORTFOLIO_PHOTO_BYTES,
    label: "Foto",
  });
  assert.equal(tooBigPhoto.ok, false);
  if (!tooBigPhoto.ok) assert.equal(tooBigPhoto.status, 413);

  // Exactly at the cap is allowed; the map cap is larger than the photo cap.
  assert.equal(
    validatePortfolioImageUpload({
      size: MAX_PORTFOLIO_PHOTO_BYTES,
      bytes: JPEG,
      maxBytes: MAX_PORTFOLIO_PHOTO_BYTES,
      label: "Foto",
    }).ok,
    true
  );
  assert.ok(MAX_PORTFOLIO_MAP_BYTES > MAX_PORTFOLIO_PHOTO_BYTES);
  assert.ok(MAX_PORTFOLIO_PHOTOS > 0);
  assert.ok(MAX_TOTAL_PORTFOLIO_PHOTO_BYTES >= MAX_PORTFOLIO_PHOTO_BYTES);
});

test("rankDisplayLabel maps Ketua to OG, Wakil to OOG, Junior to Anggota", () => {
  assert.equal(rankDisplayLabel("Ketua"), "OG");
  assert.equal(rankDisplayLabel("Wakil"), "OOG");
  assert.equal(rankDisplayLabel("Junior"), "Anggota");
  assert.equal(rankDisplayLabel("  ketua  "), "OG");
  assert.equal(rankDisplayLabel("Senior"), "Senior");
  assert.equal(rankDisplayLabel("Penasihat"), "Penasihat");
  assert.equal(rankDisplayLabel("Prospek"), "Prospek");
  assert.equal(rankDisplayLabel(null), "Prospek");
  assert.equal(rankDisplayLabel(undefined), "Prospek");
  assert.equal(rankDisplayLabel(""), "Prospek");
  // Unknown stored names pass through unchanged.
  assert.equal(rankDisplayLabel("Enforcer"), "Enforcer");
});

test("isOgRank is true only for Ketua / OG", () => {
  assert.equal(isOgRank("Ketua"), true);
  assert.equal(isOgRank("OG"), true);
  assert.equal(isOgRank("  ketua "), true);
  assert.equal(isOgRank("Wakil"), false);
  assert.equal(isOgRank("OOG"), false);
  assert.equal(isOgRank("Junior"), false);
  assert.equal(isOgRank(null), false);
  assert.equal(isOgRank(undefined), false);
});

test("portfolio i18n copy keys are complete and equal between ID and EN", () => {
  const idKeys = portfolioCopyKeys(PORTFOLIO_COPY.id).sort();
  const enKeys = portfolioCopyKeys(PORTFOLIO_COPY.en).sort();
  assert.ok(idKeys.length > 0);
  assert.deepEqual(idKeys, enKeys);
});

test("chapters and org roles counts match between ID and EN", () => {
  assert.equal(
    PORTFOLIO_COPY.id.chapters.length,
    PORTFOLIO_COPY.en.chapters.length
  );
  assert.ok(PORTFOLIO_COPY.id.chapters.length > 0);
  assert.deepEqual(
    PORTFOLIO_COPY.id.chapters.map((chapter) => chapter.id),
    PORTFOLIO_COPY.en.chapters.map((chapter) => chapter.id)
  );
  assert.equal(
    PORTFOLIO_COPY.id.org.roles.length,
    PORTFOLIO_COPY.en.org.roles.length
  );
  assert.ok(PORTFOLIO_COPY.id.org.roles.length > 0);
  assert.equal(PORTFOLIO_COPY.id.blocks.length, PORTFOLIO_COPY.en.blocks.length);
  assert.equal(
    PORTFOLIO_COPY.id.culture.pillars.length,
    PORTFOLIO_COPY.en.culture.pillars.length
  );
  assert.equal(PORTFOLIO_COPY.id.join.steps.length, PORTFOLIO_COPY.en.join.steps.length);
});

test("portfolio copy keeps its street slang in both languages", () => {
  const idCopy = JSON.stringify(PORTFOLIO_COPY.id).toLowerCase();
  const enCopy = JSON.stringify(PORTFOLIO_COPY.en).toLowerCase();
  assert.ok(idCopy.includes("cabut"), "ID copy should contain 'cabut'");
  assert.ok(idCopy.includes("nongkrong"), "ID copy should contain 'nongkrong'");
  assert.ok(enCopy.includes("ain't"), "EN copy should contain \"ain't\"");
  assert.ok(enCopy.includes("slide"), "EN copy should contain 'slide'");
});

import { DEFAULT_PORTFOLIO_ACTS, DEFAULT_PORTFOLIO_PHOTOS, resolveActs, resolvePhotos } from "../src/lib/portfolio-defaults";

test("portfolio defaults fill acts/photos and owner content overrides", () => {
  assert.equal(resolveActs([]).length, 2);
  assert.equal(resolvePhotos(null).length, 4);
  const mine = [{ id: "x", youtubeId: "oFV3DKr9-AE" }];
  // Owner ACT on top, defaults still visible below (newest first).
  const merged = resolveActs(mine);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, "x");
  assert.deepEqual(merged.slice(1).map((a) => a.id), ["default-act-02", "default-act-01"]);
  // Same video published by owner: default duplicate is skipped.
  const dup = resolveActs([{ id: "y", youtubeId: DEFAULT_PORTFOLIO_ACTS[0].youtubeId }]);
  assert.equal(dup.length, 2);
  assert.equal(resolvePhotos(mine), mine);
  for (const act of DEFAULT_PORTFOLIO_ACTS) assert.equal(parseYouTubeVideoId(act.youtubeId), act.youtubeId);
  assert.equal(new Set(DEFAULT_PORTFOLIO_PHOTOS.map((p) => p.id)).size, 4);
});
