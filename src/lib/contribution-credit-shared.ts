import type { ContributionMethod } from "@/generated/prisma/client";
import { OFFICIAL_CONTRIBUTION_RULES } from "./rules";

/**
 * Pure overpayment-credit math (no DB). Weekly quota = rule.min
 * (MATERIAL 500, DAUN_KANABIS 100, UANG_IC 25000), no deposit cap.
 * Credit applies per item method; UANG_IC never earns credit.
 */

export function isCreditMethod(method: ContributionMethod): boolean {
  return method !== "UANG_IC";
}

export function quotaFor(method: ContributionMethod): number {
  return OFFICIAL_CONTRIBUTION_RULES[method].min;
}

export function splitOverpayment(
  method: ContributionMethod,
  quantity: number
): { quota: number; excess: number; complete: boolean } {
  const quota = quotaFor(method);
  return {
    quota,
    // Cash never earns credit; item methods carry the excess over.
    excess: isCreditMethod(method) ? Math.max(0, quantity - quota) : 0,
    complete: quantity >= quota,
  };
}

export interface CreditBalance {
  method: ContributionMethod;
  balance: number;
}

export interface CreditApplicationPlan {
  method: ContributionMethod;
  applied: number;
  remaining: number;
  quota: number;
  complete: boolean;
  shortfall: number;
}

/**
 * Picks which method's credit covers this week: highest quota coverage
 * first (a full cover beats a partial), then largest balance.
 */
export function planCreditApplication(
  credits: CreditBalance[]
): CreditApplicationPlan | null {
  const usable = credits.filter(
    (credit) => credit.balance > 0 && isCreditMethod(credit.method)
  );
  if (usable.length === 0) return null;

  const ranked = [...usable].sort((a, b) => {
    const coverageA = Math.min(a.balance, quotaFor(a.method)) / quotaFor(a.method);
    const coverageB = Math.min(b.balance, quotaFor(b.method)) / quotaFor(b.method);
    if (coverageB !== coverageA) return coverageB - coverageA;
    return b.balance - a.balance;
  });

  const chosen = ranked[0];
  const quota = quotaFor(chosen.method);
  const applied = Math.min(chosen.balance, quota);
  return {
    method: chosen.method,
    applied,
    remaining: chosen.balance - applied,
    quota,
    complete: applied >= quota,
    shortfall: Math.max(0, quota - applied),
  };
}

/**
 * Pure multi-week simulation used by tests: deposit once, then each
 * following week credit auto-applies until it runs out.
 */
export function simulateCreditWeeks(
  method: ContributionMethod,
  depositQuantity: number,
  weeks: number
): Array<{
  week: number;
  appliedFromCredit: number;
  complete: boolean;
  creditAfter: number;
}> {
  const { excess } = splitOverpayment(method, depositQuantity);
  let credit = excess;
  const rows = [];
  for (let week = 1; week <= weeks; week += 1) {
    const plan = planCreditApplication([{ method, balance: credit }]);
    const applied = plan?.applied ?? 0;
    credit -= applied;
    rows.push({
      week,
      appliedFromCredit: applied,
      complete: plan?.complete ?? false,
      creditAfter: credit,
    });
  }
  return rows;
}

