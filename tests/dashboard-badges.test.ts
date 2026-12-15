import assert from "node:assert/strict";
import test from "node:test";

import {
  badgeForNavHref,
  computeDashboardBadges,
  countMembersWithoutContribution,
} from "../src/lib/dashboard-badges";

test("members without contribution: missing row and PENDING count, submitted do not", () => {
  const active = ["a", "b", "c", "d", "e", "f"];
  const rows = [
    { memberId: "a", status: "PENDING" as const },
    { memberId: "b", status: "REVIEW" as const },
    { memberId: "c", status: "COMPLETE" as const },
    { memberId: "d", status: "LATE" as const },
    { memberId: "e", status: "INACTIVE" as const },
    // "f" has no current-period row at all.
    // A row for a non-active member must not affect the count.
    { memberId: "ghost", status: "PENDING" as const },
  ];
  assert.equal(countMembersWithoutContribution(active, rows), 2);
});

test("members without contribution: empty roster and duplicate ids", () => {
  assert.equal(countMembersWithoutContribution([], []), 0);
  assert.equal(countMembersWithoutContribution(["a", "a"], []), 1);
  assert.equal(
    countMembersWithoutContribution(
      ["a"],
      [{ memberId: "a", status: "COMPLETE" }]
    ),
    0
  );
});

test("computeDashboardBadges sanitizes counts", () => {
  assert.deepEqual(
    computeDashboardBadges({
      reviewCount: 3.9,
      activeMemberIds: ["a"],
      currentContributions: [],
      lowStockCount: -2,
    }),
    { contributions: 3, members: 1, inventory: 0, scan: 0 }
  );
  assert.deepEqual(
    computeDashboardBadges({
      reviewCount: Number.NaN,
      activeMemberIds: [],
      currentContributions: [],
      lowStockCount: Number.POSITIVE_INFINITY,
    }),
    { contributions: 0, members: 0, inventory: 0, scan: 0 }
  );
});

test("badgeForNavHref maps nav items and hides zero counts", () => {
  const badges = { contributions: 2, members: 5, inventory: 1, scan: 0 };
  assert.deepEqual(badgeForNavHref("/dashboard/contributions", badges), {
    count: 2,
    ariaLabel: "2 setoran menunggu review",
  });
  assert.deepEqual(badgeForNavHref("/dashboard/members", badges), {
    count: 5,
    ariaLabel: "5 member aktif belum setor periode ini",
  });
  assert.deepEqual(badgeForNavHref("/dashboard/inventory", badges), {
    count: 1,
    ariaLabel: "1 item stok menipis",
  });
  assert.equal(badgeForNavHref("/dashboard", badges), null);
  assert.equal(badgeForNavHref("/dashboard/settings", badges), null);
  assert.equal(
    badgeForNavHref("/dashboard/contributions", {
      contributions: 0,
      members: 0,
      inventory: 0,
      scan: 0,
    }),
    null
  );
});
