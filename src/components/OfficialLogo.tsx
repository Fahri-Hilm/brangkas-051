import React from "react";
import Image from "next/image";

interface OfficialLogoProps {
  size?: "sm" | "md" | "lg" | "hero";
  withStage?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<OfficialLogoProps["size"]>, string> = {
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-24 w-24",
  hero: "h-48 w-48 sm:h-60 sm:w-60 md:h-72 md:w-72",
};

export function OfficialLogo({
  size = "md",
  withStage = false,
  className = "",
}: OfficialLogoProps) {
  return (
    <div
      className={`relative flex items-center justify-center select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {withStage && (
        <div
          className="pointer-events-none absolute inset-[-18%] flex items-center justify-center"
          aria-hidden="true"
        >
          {/* Breathing crimson aura behind the transparent emblem */}
          <div
            className="absolute inset-4 rounded-full animate-pulse-aura"
            style={{
              background:
                "radial-gradient(circle, rgba(227,41,53,0.34) 0%, rgba(167,25,36,0.14) 48%, transparent 72%)",
              filter: "blur(18px)",
            }}
          />
          {/* Outer slow-rotating tactical ring */}
          <svg
            viewBox="0 0 200 200"
            className="h-full w-full opacity-35 animate-spin-slow"
          >
            <circle
              cx="100"
              cy="100"
              r="94"
              fill="none"
              stroke="#A71924"
              strokeWidth="0.75"
              strokeDasharray="6 10"
            />
            <circle
              cx="100"
              cy="100"
              r="84"
              fill="none"
              stroke="rgba(242,240,236,0.22)"
              strokeWidth="0.5"
              strokeDasharray="2 14"
            />
          </svg>
          {/* Inner counter-rotating subtle ring */}
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-3 h-[calc(100%-24px)] w-[calc(100%-24px)] opacity-25 animate-spin-slow-reverse"
          >
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke="#E32935"
              strokeWidth="0.6"
              strokeDasharray="18 24 4 24"
            />
          </svg>
        </div>
      )}

      <Image
        src="/images/051-logo.png"
        alt="051 Sex Money Murder Official Emblem"
        fill
        sizes="(max-width: 640px) 192px, 288px"
        className="z-10 object-contain drop-shadow-[0_10px_28px_rgba(167,25,36,0.35)]"
        draggable={false}
      />
    </div>
  );
}
