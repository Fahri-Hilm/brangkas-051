import React from "react";
import type { ContributionStatus } from "@/generated/prisma/client";
import { CONTRIBUTION_STATUS_META } from "@/lib/rules";

export function StatusBadge({ status }: { status: ContributionStatus }) {
  const meta = CONTRIBUTION_STATUS_META[status] ?? CONTRIBUTION_STATUS_META.PENDING;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider uppercase ${meta.colorClass}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.hex }}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}
