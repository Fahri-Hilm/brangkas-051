"use client";

import React from "react";
import { Printer } from "lucide-react";

/** Screen-only print trigger for /poster (hidden by the print CSS). */
export function PrintPosterButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-[48px] items-center gap-2 rounded bg-[#A71924] px-6 py-3 font-display text-sm uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:bg-[#E32935]"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      Cetak Poster A4
    </button>
  );
}
