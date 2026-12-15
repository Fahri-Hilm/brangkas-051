import assert from "node:assert/strict";
import test from "node:test";

import {
  isCreditMethod,
  planCreditApplication,
  quotaFor,
  simulateCreditWeeks,
  splitOverpayment,
} from "../src/lib/contribution-credit-shared";
import { validateContributionAmount } from "../src/lib/rules";

test("quota per method: Material 500, Daun Kanabis 100, Uang IC 25000", () => {
  assert.equal(quotaFor("MATERIAL"), 500);
  assert.equal(quotaFor("DAUN_KANABIS"), 100);
  assert.equal(quotaFor("UANG_IC"), 25000);
});

test("Material 250 is not lunas, 500 is, no upper cap", () => {
  assert.equal(validateContributionAmount("MATERIAL", 250).valid, false);
  assert.equal(validateContributionAmount("MATERIAL", 499).valid, false);
  assert.equal(validateContributionAmount("MATERIAL", 500).valid, true);
  assert.equal(validateContributionAmount("MATERIAL", 5000).valid, true);
  assert.equal(splitOverpayment("MATERIAL", 250).complete, false);
  assert.equal(splitOverpayment("MATERIAL", 250).excess, 0);
});

test("excess over quota becomes credit, unlimited", () => {
  assert.deepEqual(splitOverpayment("MATERIAL", 1000), {
    quota: 500,
    excess: 500,
    complete: true,
  });
  assert.equal(splitOverpayment("MATERIAL", 2750).excess, 2250);
  assert.equal(splitOverpayment("DAUN_KANABIS", 350).excess, 250);
});

test("Uang IC never earns credit, cash goes to treasury as-is", () => {
  assert.equal(isCreditMethod("UANG_IC"), false);
  assert.equal(isCreditMethod("MATERIAL"), true);
  assert.equal(isCreditMethod("DAUN_KANABIS"), true);
  assert.equal(splitOverpayment("UANG_IC", 100000).excess, 0);
  assert.equal(splitOverpayment("UANG_IC", 100000).complete, true);
  assert.equal(
    planCreditApplication([{ method: "UANG_IC", balance: 100000 }]),
    null
  );
});

test("deposit 1500 Material: next two weeks auto lunas, then deposit again", () => {
  const weeks = simulateCreditWeeks("MATERIAL", 1500, 3);
  assert.deepEqual(weeks, [
    { week: 1, appliedFromCredit: 500, complete: true, creditAfter: 500 },
    { week: 2, appliedFromCredit: 500, complete: true, creditAfter: 0 },
    { week: 3, appliedFromCredit: 0, complete: false, creditAfter: 0 },
  ]);
});

test("deposit 1000 Material: next week auto lunas, following week deposit again", () => {
  const weeks = simulateCreditWeeks("MATERIAL", 1000, 2);
  assert.equal(weeks[0].complete, true);
  assert.equal(weeks[0].creditAfter, 0);
  assert.equal(weeks[1].complete, false);
});

test("partial credit applies and leaves a shortfall to top up", () => {
  const plan = planCreditApplication([{ method: "MATERIAL", balance: 250 }]);
  assert.deepEqual(plan, {
    method: "MATERIAL",
    applied: 250,
    remaining: 0,
    quota: 500,
    complete: false,
    shortfall: 250,
  });
  // 750 deposit -> 250 credit -> next week needs 250 top-up
  const weeks = simulateCreditWeeks("MATERIAL", 750, 1);
  assert.equal(weeks[0].appliedFromCredit, 250);
  assert.equal(weeks[0].complete, false);
});

test("plan picks full coverage over partial across item methods", () => {
  const plan = planCreditApplication([
    { method: "MATERIAL", balance: 250 },
    { method: "DAUN_KANABIS", balance: 100 },
  ]);
  assert.equal(plan?.method, "DAUN_KANABIS");
  assert.equal(plan?.complete, true);
});

test("no credit, no plan; negative balance never auto-applies", () => {
  assert.equal(planCreditApplication([]), null);
  assert.equal(
    planCreditApplication([{ method: "MATERIAL", balance: -500 }]),
    null
  );
});
