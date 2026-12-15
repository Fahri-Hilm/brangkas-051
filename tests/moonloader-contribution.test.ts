import assert from "node:assert/strict";
import test from "node:test";
import {
  methodFromLogDetail,
  moonloaderContributionSchema,
  moonloaderMarker,
  notesContainMarker,
  quantityFromLogDetail,
} from "../src/lib/moonloader-contribution";

test("logs SIMPAN mapping: material/marjun/kas only", () => {
  assert.equal(methodFromLogDetail("Item", "Material x200"), "MATERIAL");
  assert.equal(methodFromLogDetail("Item", "Daun Ganja x100"), "DAUN_KANABIS");
  assert.equal(methodFromLogDetail(null, "Marjun 100"), "DAUN_KANABIS");
  assert.equal(methodFromLogDetail("Kas", "$25.000"), "UANG_IC");
  assert.equal(methodFromLogDetail("Kas", "Dirty Money $5.000"), null);
  assert.equal(methodFromLogDetail("Senjata", "AK47 300 ammo"), null);
  assert.equal(methodFromLogDetail("Item", "Kevlar x2"), null);
});

test("quantity from log detail", () => {
  assert.equal(quantityFromLogDetail("Material x200"), 200);
  assert.equal(quantityFromLogDetail("$25.000"), 25000);
  assert.equal(quantityFromLogDetail("Daun Ganja 100"), 100);
  assert.equal(quantityFromLogDetail("tanpa angka"), null);
});

test("dedupe marker in notes", () => {
  const notes = `${moonloaderMarker("log-abc")} setor`;
  assert.equal(notesContainMarker(notes, "log-abc"), true);
  assert.equal(notesContainMarker(notes, "log-xyz"), false);
  assert.equal(notesContainMarker(null, "log-abc"), false);
});

test("schema accepts command deposit, rejects bad quantity", () => {
  const ok = moonloaderContributionSchema.parse({
    memberName: "Deja_Kamari",
    method: "MATERIAL",
    quantity: 200,
    clientId: "cmd-1",
  });
  assert.equal(ok.source, "command");
  assert.throws(() =>
    moonloaderContributionSchema.parse({
      memberName: "X",
      method: "MATERIAL",
      quantity: 0,
      clientId: "cmd-2",
    })
  );
});

import { matchMemberName } from "../src/lib/moonloader-contribution";

test("partial name matching: first or last name, ambiguous never guessed", () => {
  const members = [
    { rpNickname: "Deja_Kamari" },
    { rpNickname: "Rex_Enggelbert" },
    { rpNickname: "Deja_Smith" },
    { rpNickname: "Jack_North" },
  ];
  const kamari = matchMemberName("kamari", members);
  assert.equal(kamari.kind, "unique");
  if (kamari.kind === "unique") assert.equal(kamari.member.rpNickname, "Deja_Kamari");
  const rex = matchMemberName("REX", members);
  assert.equal(rex.kind, "unique");
  const exact = matchMemberName("deja kamari", members);
  assert.equal(exact.kind, "exact");
  const amb = matchMemberName("deja", members);
  assert.equal(amb.kind, "ambiguous");
  if (amb.kind === "ambiguous") assert.equal(amb.candidates.length, 2);
  assert.equal(matchMemberName("zzz", members).kind, "none");
});
