import assert from "node:assert/strict";
import test from "node:test";

import {
  mergePublicFeed,
  parseFeedLimit,
  toPublicFeedAnnouncement,
  toPublicFeedContribution,
  toPublicFeedInventory,
} from "../src/lib/public-feed";

const at = new Date("2026-12-14T10:00:00.000Z");

test("verified contribution maps to name + method + amount + time only", () => {
  const item = toPublicFeedContribution({
    id: "c1",
    status: "COMPLETE",
    method: "UANG_IC",
    quantity: 25000,
    verifiedAt: at,
    submittedAt: null,
    member: { rpNickname: "Raka" },
    // Hostile extras that must never be copied through:
    proofUrl: "https://example.invalid/bukti.jpg",
    notes: "catatan internal",
    memberId: "member-uuid",
  });
  assert.ok(item);
  assert.equal(item.title, "Raka");
  assert.match(item.detail, /Uang IC \$25\.000 IC terverifikasi/);
  assert.equal(item.occurredAt, at.toISOString());
  const serialized = JSON.stringify(item);
  assert.doesNotMatch(serialized, /proof|bukti|catatan|member-uuid/);
  assert.deepEqual(Object.keys(item).sort(), [
    "detail",
    "id",
    "occurredAt",
    "title",
    "type",
  ]);
});

test("unverified / method-less contributions are excluded", () => {
  for (const status of ["PENDING", "REVIEW", "INACTIVE"]) {
    assert.equal(
      toPublicFeedContribution({
        id: "c2",
        status,
        method: "MATERIAL",
        quantity: 200,
        verifiedAt: at,
        submittedAt: at,
        member: { rpNickname: "Raka" },
      }),
      null
    );
  }
  assert.equal(
    toPublicFeedContribution({
      id: "c3",
      status: "LATE",
      method: null,
      quantity: 0,
      verifiedAt: at,
      submittedAt: at,
      member: { rpNickname: "Raka" },
    }),
    null
  );
  const late = toPublicFeedContribution({
    id: "c4",
    status: "LATE",
    method: "DAUN_KANABIS",
    quantity: 120,
    verifiedAt: null,
    submittedAt: at,
    member: { rpNickname: "Raka" },
  });
  assert.match(late?.detail ?? "", /120 gram terverifikasi \(terlambat\)/);
});

test("announcement needs publishedAt and truncates excerpt", () => {
  assert.equal(
    toPublicFeedAnnouncement({
      id: "a1",
      title: "Draft",
      content: "belum terbit",
      category: "GENERAL",
      publishedAt: null,
    }),
    null
  );
  const item = toPublicFeedAnnouncement({
    id: "a2",
    title: "Tutup Buku",
    content: "x".repeat(200),
    category: "IMPORTANT_NOTICE",
    publishedAt: at,
    authorId: "user-uuid",
  });
  assert.ok(item);
  assert.equal(item.detail.length, 141); // 140 chars + ellipsis
  assert.doesNotMatch(JSON.stringify(item), /user-uuid/);
});

test("AMMO/KEVLAR movements excluded, description never copied", () => {
  for (const category of ["AMMO", "KEVLAR"]) {
    assert.equal(
      toPublicFeedInventory({
        id: "i1",
        txType: "IN",
        quantity: 50,
        createdAt: at,
        item: { name: "Rahasia", unit: "pcs", category },
        description: "detail internal",
      }),
      null
    );
  }
  const item = toPublicFeedInventory({
    id: "i2",
    txType: "OUT",
    quantity: -30,
    createdAt: at,
    item: { name: "Material", unit: "pcs", category: "MATERIAL" },
    description: "detail internal",
    userId: "user-uuid",
  });
  assert.equal(item?.detail, "Stok keluar 30 pcs");
  assert.doesNotMatch(JSON.stringify(item), /internal|user-uuid/);
});

test("merge sorts newest first, drops nulls, clamps limit", () => {
  const older = {
    id: "x:1",
    type: "contribution" as const,
    title: "A",
    detail: "d",
    occurredAt: "2026-12-14T09:00:00.000Z",
  };
  const newer = { ...older, id: "x:2", occurredAt: "2026-12-14T11:00:00.000Z" };
  assert.deepEqual(
    mergePublicFeed([[older, null], [newer]], 20).map((i) => i.id),
    ["x:2", "x:1"]
  );
  assert.equal(mergePublicFeed([[older, newer]], 1).length, 1);
  assert.equal(parseFeedLimit(null), 20);
  assert.equal(parseFeedLimit("abc"), 20);
  assert.equal(parseFeedLimit("999"), 50);
  assert.equal(parseFeedLimit("0"), 1);
});
