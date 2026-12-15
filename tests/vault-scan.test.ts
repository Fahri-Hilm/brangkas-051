import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateScanEntries,
  categoryForItemName,
  diffScanAgainstStock,
  evaluateAutoApply,
  generateScanApiKey,
  hashScanPayload,
  normalizeItemName,
  parseHolsterDialog,
  parseLemariDialog,
  parseMoneyVaultDialog,
  parseVaultLogsDialog,
  scanApiKeyMatches,
  summarizeScan,
  vaultLogDedupeHash,
  vaultScanPayloadSchema,
} from "../src/lib/vault-scan";

// Fixtures transcribed from Averon Roleplay screenshots (2026-12-15).
const LEMARI_PAGE_1 = [
  "Nama Item\tJumlah",
  "Olahan Metal\t624",
  "Batu\t186",
  "Jerigen\t1",
  "Material\t1646",
  "Daun Ganja\t586",
  "Kevlar\t10",
  "Plastik\t2077",
  "Sampah Makanan\t55",
  "Heroin\t83",
  "Marijuana\t7",
  "{00FF00}>> Selanjutnya",
].join("\n");

const LEMARI_PAGE_2 = [
  "Nama Item\tJumlah",
  "Sabu\t3",
  "Umpan Lv2\t90",
  "Botol\t159",
  "Toolkit\t8",
  "Udud\t4",
  "Giok Kristal\t5",
  "{FF0000}<< Sebelumnya",
].join("\n");

const HOLSTER = [
  "#\tWeapon\tAmmo",
  "1\tAK47\t323",
  "2\tShotgun\t440",
  "3\tFlowers\t3",
  "4\tKatana\t2",
  "5\tDesert Eagle\t500",
  "6\tBaseball Bat\t1",
  "7\tBaseball Bat\t1",
  "8\t{00FF00}Kosong\t0",
  "9\t{00FF00}Kosong\t0",
].join("\n");

const MONEY_VAULT =
  "Badside/family ini memiliki saldo sebesar:\n{00FF00}$210,315\n{FF0000}$0";

const LOGS_PAGE_1 = [
  "Waktu\tAnggota\tAksi\tDetail",
  "2026-12-15 01:35\tJack_North\t{00FF00}+ SIMPAN\t{00FFFF}[Kas] {FFFFFF}Uang Bersih ($26,300)",
  "2026-12-15 01:34\tJack_North\t{FF0000}- AMBIL\t{FFFF00}[Senjata] {FFFFFF}Shotgun (440 ammo)",
  "2026-12-15 01:12\tJack_North\t{FF0000}- AMBIL\t{FF00FF}[Item] {FFFFFF}Marijuana (170x)",
  "2026-12-14 23:03\tJack_North\t{00FF00}+ SIMPAN\t{FF00FF}[Item] {FFFFFF}Udud (4x)",
  "{00FF00}>> Selanjutnya",
].join("\n");

test("parseLemariDialog reads both pages and skips header/pagination", () => {
  const page1 = parseLemariDialog(LEMARI_PAGE_1);
  assert.equal(page1.length, 10);
  assert.deepEqual(page1[0], { name: "Olahan Metal", quantity: 624 });
  assert.deepEqual(page1.find((i) => i.name === "Material"), {
    name: "Material",
    quantity: 1646,
  });
  const page2 = parseLemariDialog(LEMARI_PAGE_2);
  assert.equal(page2.length, 6);
  assert.deepEqual(page2.at(-1), { name: "Giok Kristal", quantity: 5 });
});

test("parseHolsterDialog skips Kosong slots", () => {
  const weapons = parseHolsterDialog(HOLSTER);
  assert.equal(weapons.length, 7);
  assert.deepEqual(weapons[0], { name: "AK47", ammo: 323 });
});

test("parseMoneyVaultDialog reads clean then dirty", () => {
  assert.deepEqual(parseMoneyVaultDialog(MONEY_VAULT), { clean: 210315, dirty: 0 });
});

test("parseVaultLogsDialog parses time/member/action/category/detail", () => {
  const logs = parseVaultLogsDialog(LOGS_PAGE_1);
  assert.equal(logs.length, 4);
  assert.deepEqual(logs[0], {
    time: "2026-12-15 01:35",
    member: "Jack_North",
    action: "SIMPAN",
    category: "Kas",
    detail: "Uang Bersih ($26,300)",
  });
  assert.equal(logs[1].action, "AMBIL");
  assert.equal(logs[1].category, "Senjata");
});

test("aggregate merges duplicate weapon slots and maps categories", () => {
  const payload = vaultScanPayloadSchema.parse({
    scannerName: "Jack_North",
    items: [...parseLemariDialog(LEMARI_PAGE_1), ...parseLemariDialog(LEMARI_PAGE_2)],
    weapons: parseHolsterDialog(HOLSTER),
    money: parseMoneyVaultDialog(MONEY_VAULT),
    logs: parseVaultLogsDialog(LOGS_PAGE_1),
  });
  const entries = aggregateScanEntries(payload);
  const bat = entries.find((e) => e.name === "Baseball Bat");
  assert.equal(bat?.quantity, 2);
  assert.equal(bat?.category, "AMMO");
  assert.equal(bat?.publicVisible, false);
  assert.equal(entries.find((e) => e.name === "Kevlar")?.category, "KEVLAR");
  assert.equal(entries.find((e) => e.name === "Kevlar")?.publicVisible, false);
  assert.equal(entries.find((e) => e.name === "Daun Ganja")?.category, "DAUN_KANABIS");
  assert.equal(entries.find((e) => e.name === "Olahan Metal")?.category, "MATERIAL");
  assert.equal(entries.find((e) => e.name === "Toolkit")?.category, "OTHER_EQUIPMENT");
  assert.equal(entries.find((e) => e.name === "Dirty Money")?.quantity, 0);

  const summary = summarizeScan(payload);
  assert.equal(summary.cleanMoney, 210315);
  assert.equal(summary.logCount, 4);
  assert.equal(summary.weaponKinds, 6);
});

test("diff against current stock flags new items", () => {
  const payload = vaultScanPayloadSchema.parse({
    scannerName: "Jack_North",
    items: parseLemariDialog(LEMARI_PAGE_1),
  });
  const stock = new Map([[normalizeItemName("Material"), 3105]]);
  const diff = diffScanAgainstStock(payload, stock);
  const material = diff.find((d) => d.name === "Material");
  assert.deepEqual(
    { current: material?.current, scanned: material?.scanned, diff: material?.diff },
    { current: 3105, scanned: 1646, diff: -1459 }
  );
  assert.equal(diff.find((d) => d.name === "Kevlar")?.isNew, true);
});

test("payload hash stable, log dedupe hash stable, empty scan rejected", () => {
  const payload = vaultScanPayloadSchema.parse({
    scannerName: "Jack_North",
    items: parseLemariDialog(LEMARI_PAGE_2),
    logs: parseVaultLogsDialog(LOGS_PAGE_1),
  });
  assert.equal(hashScanPayload(payload), hashScanPayload({ ...payload }));
  assert.equal(
    vaultLogDedupeHash(payload.logs[0]),
    vaultLogDedupeHash({ ...payload.logs[0] })
  );
  assert.throws(() => vaultScanPayloadSchema.parse({ scannerName: "X" }));
});

test("api key generation + hash match, wrong key rejected", () => {
  const { plain, hash } = generateScanApiKey();
  assert.ok(plain.startsWith("b051_"));
  assert.equal(scanApiKeyMatches(plain, hash), true);
  assert.equal(scanApiKeyMatches("b051_wrong", hash), false);
  assert.equal(categoryForItemName("Marijuana"), "DAUN_KANABIS");
});

import { groupInventoryItems, isSensitiveItemName } from "../src/lib/inventory-groups";
import { isSensitivePublicItem } from "../src/lib/public-inventory";
import { badgeForNavHref, computeDashboardBadges } from "../src/lib/dashboard-badges";

test("sensitive decision: heroin/sabu/dirty money War Mode, ganja public", () => {
  assert.equal(isSensitiveItemName("Heroin"), true);
  assert.equal(isSensitivePublicItem({ name: "Sabu", category: "OTHER_EQUIPMENT" }), true);
  assert.equal(isSensitivePublicItem({ name: "Dirty Money", category: "UANG_IC" }), true);
  assert.equal(isSensitivePublicItem({ name: "Daun Ganja", category: "DAUN_KANABIS" }), false);
  assert.equal(isSensitivePublicItem({ name: "AK47", category: "AMMO" }), true);
});

test("inventory grouping orders Averon categories", () => {
  const groups = groupInventoryItems([
    { name: "Toolkit", category: "OTHER_EQUIPMENT" },
    { name: "Material", category: "MATERIAL" },
    { name: "AK47", category: "AMMO" },
  ]);
  assert.deepEqual(groups.map((g) => g.category), ["MATERIAL", "AMMO", "OTHER_EQUIPMENT"]);
});

test("pending scan badge maps to scan nav", () => {
  const badges = computeDashboardBadges({
    reviewCount: 0,
    activeMemberIds: [],
    currentContributions: [],
    lowStockCount: 0,
    pendingScanCount: 2,
  });
  assert.equal(badgeForNavHref("/dashboard/scan", badges)?.count, 2);
});

test("content hash ignores clientScanId, scanner, order, duplicate logs", () => {
  const base = vaultScanPayloadSchema.parse({
    clientScanId: "scan-111-111",
    scannerName: "Jack_North",
    items: parseLemariDialog(LEMARI_PAGE_1),
    weapons: parseHolsterDialog(HOLSTER),
    money: parseMoneyVaultDialog(MONEY_VAULT),
    logs: parseVaultLogsDialog(LOGS_PAGE_1),
  });
  const resent = vaultScanPayloadSchema.parse({
    clientScanId: "scan-999-999",
    scannerName: "Orang_Lain",
    source: "import-json",
    items: [...base.items].reverse(),
    weapons: [...base.weapons].reverse(),
    money: { dirty: 0, clean: 210315 },
    logs: [...base.logs].reverse().concat(base.logs[0]),
  });
  assert.equal(hashScanPayload(base), hashScanPayload(resent));
  const changed = vaultScanPayloadSchema.parse({
    ...base,
    items: base.items.map((i) =>
      i.name === "Material" ? { ...i, quantity: i.quantity + 1 } : i
    ),
  });
  assert.notEqual(hashScanPayload(base), hashScanPayload(changed));
});

test("re-applying identical snapshot yields zero diffs", () => {
  const payload = vaultScanPayloadSchema.parse({
    scannerName: "Jack_North",
    items: parseLemariDialog(LEMARI_PAGE_1),
    weapons: parseHolsterDialog(HOLSTER),
    money: parseMoneyVaultDialog(MONEY_VAULT),
  });
  const stock = new Map(
    aggregateScanEntries(payload).map((e) => [normalizeItemName(e.name), e.quantity])
  );
  const diff = diffScanAgainstStock(payload, stock);
  assert.ok(diff.every((d) => d.diff === 0 && !d.isNew));
});

test("auto-apply guardrails: clean complete scan passes", () => {
  const payload = vaultScanPayloadSchema.parse({
    scannerName: "Jack_North",
    complete: true,
    items: [{ name: "Material", quantity: 1600 }],
    weapons: [{ name: "AK47", ammo: 300 }],
    money: { clean: 210315, dirty: 0 },
  });
  const stock = new Map([
    [normalizeItemName("Material"), { name: "Material", quantity: 1646 }],
    [normalizeItemName("AK47"), { name: "AK47", quantity: 323 }],
    [normalizeItemName("Dirty Money"), { name: "Dirty Money", quantity: 0 }],
  ]);
  const decision = evaluateAutoApply(payload, stock, 200000);
  assert.equal(decision.allowed, true);
  assert.deepEqual(decision.reasons, []);
});

test("auto-apply guardrails: incomplete, new, missing, drop, cash blocked", () => {
  const base = {
    scannerName: "Jack_North",
    complete: true,
    items: [{ name: "Material", quantity: 100 }],
    weapons: [{ name: "AK47", ammo: 300 }],
    money: { clean: 500000, dirty: 0 },
  };
  const stock = new Map([
    [normalizeItemName("Material"), { name: "Material", quantity: 1646 }],
    [normalizeItemName("AK47"), { name: "AK47", quantity: 323 }],
    [normalizeItemName("Dirty Money"), { name: "Dirty Money", quantity: 0 }],
    [normalizeItemName("Kevlar"), { name: "Kevlar", quantity: 10 }],
  ]);
  const blocked = evaluateAutoApply(vaultScanPayloadSchema.parse(base), stock, 100000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.reasons.some((r) => r.includes("Material") && r.includes("turun drastis")));
  assert.ok(blocked.reasons.some((r) => r.includes("Kevlar") && r.includes("hilang")));
  assert.ok(blocked.reasons.some((r) => r.includes("Kas bersih")));

  const incomplete = evaluateAutoApply(
    vaultScanPayloadSchema.parse({ ...base, complete: false, money: { clean: 100000, dirty: 0 } }),
    stock,
    100000
  );
  assert.ok(incomplete.reasons.some((r) => r.includes("belum lengkap")));

  const withNew = evaluateAutoApply(
    vaultScanPayloadSchema.parse({
      ...base,
      items: [{ name: "Material", quantity: 1600 }, { name: "Item Aneh", quantity: 5 }],
      money: { clean: 100000, dirty: 0 },
    }),
    new Map([...stock].filter(([k]) => k !== normalizeItemName("Kevlar"))),
    100000
  );
  assert.ok(withNew.reasons.some((r) => r.includes("Item Aneh")));
});

test("auto-apply guardrails: tiny-count drop exempt, surge blocked", () => {
  const payload = vaultScanPayloadSchema.parse({
    scannerName: "Jack_North",
    complete: true,
    items: [{ name: "Sabu", quantity: 1 }],
    weapons: [{ name: "AK47", ammo: 300 }],
    money: { clean: 100000, dirty: 0 },
  });
  const stock = new Map([
    [normalizeItemName("Sabu"), { name: "Sabu", quantity: 3 }],
    [normalizeItemName("AK47"), { name: "AK47", quantity: 323 }],
    [normalizeItemName("Dirty Money"), { name: "Dirty Money", quantity: 0 }],
  ]);
  assert.equal(evaluateAutoApply(payload, stock, 100000).allowed, true);

  const surge = vaultScanPayloadSchema.parse({
    ...payload,
    items: [{ name: "Sabu", quantity: 5000 }],
  });
  const decision = evaluateAutoApply(surge, stock, 100000);
  assert.equal(decision.allowed, false);
  assert.ok(decision.reasons.some((r) => r.includes("naik ekstrem")));
});
