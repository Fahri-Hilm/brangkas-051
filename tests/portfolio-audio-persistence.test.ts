import assert from "node:assert/strict";
import test from "node:test";

process.env.AUTH_SECRET ??= "test-auth-secret-at-least-32-chars-long!!";

import { isPortfolioAudioPath } from "../src/lib/member-gate";

test("theme song keeps playing across every portfolio tab", () => {
  for (const path of [
    "/portofolio",
    "/portofolio/gabung",
    "/join",
    "/poster",
    "/act",
    "/act/1",
    "/portofolio/act",
    "/portofolio/bloodline",
    "/hall-of-fame",
    "/showcase",
  ]) {
    assert.equal(isPortfolioAudioPath(path), true, path);
  }
});

test("theme song stops outside the portfolio area", () => {
  for (const path of [
    "/",
    "/akses",
    "/brangkas",
    "/members",
    "/login",
    "/dashboard",
    "/dashboard/settings",
    "/portofoliox",
  ]) {
    assert.equal(isPortfolioAudioPath(path), false, path);
  }
});
