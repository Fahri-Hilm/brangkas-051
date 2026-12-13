import React from "react";
import Image from "next/image";

/**
 * Shared empty-list state: dimmed 051 emblem, Indonesian title/description
 * and an optional action (link or button). Server- and client-safe (no
 * hooks), so public pages can reuse it too.
 */
export function EmptyState({
  title,
  description,
  action,
  className = "",
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg bg-[#141414] px-6 py-10 text-center border border-[#2E2C2B] ${className}`}
    >
      <Image
        src="/images/051-logo.png"
        alt=""
        aria-hidden="true"
        width={72}
        height={75}
        className="h-[72px] w-auto opacity-35 grayscale"
      />
      <h3 className="mt-4 font-display text-lg tracking-[0.14em] uppercase text-[#F2EFE9]">
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#9E9A97]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
