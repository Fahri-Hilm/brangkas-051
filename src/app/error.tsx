"use client";

import React from "react";
import { ErrorState } from "@/components/ErrorState";

// Next 16: prop pemulihan bernama `retry` (bukan `reset`).
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorState error={error} retry={retry} />;
}
