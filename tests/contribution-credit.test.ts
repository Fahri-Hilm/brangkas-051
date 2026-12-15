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

test("quota per method: Material 200, Daun Kanabis 100, Uang IC 25000", () => {
  assert.equal(quotaFor("MATERIAL"), 200);
  assert.equal(quotaFor("DAUN_KANABIS"), 100);
  assert.equal(quotaFor("UANG_IC"), 25000);
});

test("Material 150 is not lunas, 200 is, no upper cap", () => {
  assert.equal(validateContributionAmount("MATERIAL", 150).valid, false);
  assert.equal(validateContributionAmount("MATERIAL", 199).valid, false);
  assert.equal(validateContributionAmount("MATERIAL", 200).valid, true);
  assert.equal(validateContributionAmount("MATERIAL", 5000).valid, true);
  assert.equal(splitOverpayment("MATERIAL", 150).complete, false);
  assert.equal(splitOverpayment("MATERIAL", 150).excess, 0);
  assert.equal(splitOverpayment("MATERIAL", 250).complete, true);
  assert.equal(splitOverpayment("MATERIAL", 250).excess, 50);
});

test("excess over quota becomes credit, unlimited", () => {
  assert.deepEqual(splitOverpayment("MATERIAL", 1000), {
    quota: 200,
    excess: 800,
    complete: true,
  });
  assert.equal(splitOverpayment("MATERIAL", 2750).excess, 2550);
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

test("deposit 600 Material: next two weeks auto lunas, then deposit again", () => {
  const weeks = simulateCreditWeeks("MATERIAL", 600, 3);
  assert.deepEqual(weeks, [
    { week: 1, appliedFromCredit: 200, complete: true, creditAfter: 200 },
    { week: 2, appliedFromCredit: 200, complete: true, creditAfter: 0 },
    { week: 3, appliedFromCredit: 0, complete: false, creditAfter: 0 },
  ]);
});

test("deposit 400 Material: next week auto lunas, following week deposit again", () => {
  const weeks = simulateCreditWeeks("MATERIAL", 400, 2);
  assert.equal(weeks[0].complete, true);
  assert.equal(weeks[0].creditAfter, 0);
  assert.equal(weeks[1].complete, false);
});

test("partial credit applies and leaves a shortfall to top up", () => {
  const plan = planCreditApplication([{ method: "MATERIAL", balance: 100 }]);
  assert.deepEqual(plan, {
    method: "MATERIAL",
    applied: 100,
    remaining: 0,
    quota: 200,
    complete: false,
    shortfall: 100,
  });
  // 300 deposit -> 100 credit -> next week needs 100 top-up
  const weeks = simulateCreditWeeks("MATERIAL", 300, 1);
  assert.equal(weeks[0].appliedFromCredit, 100);
  assert.equal(weeks[0].complete, false);
});

test("plan picks full coverage over partial across item methods", () => {
  const plan = planCreditApplication([
    { method: "MATERIAL", balance: 100 },
    { method: "DAUN_KANABIS", balance: 100 },
  ]);
  assert.equal(plan?.method, "DAUN_KANABIS");
  assert.equal(plan?.complete, true);
});

test("no credit, no plan; negative balance never auto-applies", () => {
  assert.equal(planCreditApplication([]), null);
  assert.equal(
    planCreditApplication([{ method: "MATERIAL", balance: -200 }]),
    null
  );
});
