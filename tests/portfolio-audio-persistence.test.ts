import assert from "node:assert/strict";
import test from "node:test";

process.env.AUTH_SECRET ??= "test-auth-secret-at-least-32-chars-long!!";

import { isPortfolioPagePath } from "../src/lib/member-gate";

test("theme song keeps playing across every portfolio tab", () => {
  for (const path of [
    "/portofolio",
    "/portofolio/gabung",
    "/join",
    "/poster",
    "/act",
    "/act/1",
  ]) {
    assert.equal(isPortfolioPagePath(path), true, path);
  }
});

test("theme song stops outside the portfolio area", () => {
  for (const path of [
    "/",
    "/akses",
    "/brangkas",
    "/members",
    "/hall-of-fame",
    "/showcase",
    "/login",
    "/dashboard",
    "/dashboard/settings",
    "/portofoliox",
  ]) {
    assert.equal(isPortfolioPagePath(path), false, path);
  }
});
