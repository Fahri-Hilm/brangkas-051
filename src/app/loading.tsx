import React from "react";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="public051 min-h-screen">
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 pb-24 lg:pb-10 sm:px-6">
        <Skeleton variant="public" />
      </main>
    </div>
  );
}
