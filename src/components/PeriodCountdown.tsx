"use client";

import React, { useEffect, useState } from "react";
import { Clock, AlertTriangle } from "lucide-react";

interface PeriodCountdownProps {
  endAtIso: string;
  compact?: boolean;
}

function getRemaining(endMs: number) {
  const diff = Math.max(0, endMs - Date.now());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { diff, days, hours, minutes, seconds };
}

export function PeriodCountdown({
  endAtIso,
  compact = false,
}: PeriodCountdownProps) {
  const endMs = new Date(endAtIso).getTime();
  const [time, setTime] = useState(() => getRemaining(endMs));

  useEffect(() => {
    setTime(getRemaining(endMs));
    const timer = setInterval(() => {
      setTime(getRemaining(endMs));
    }, 1000);
    return () => clearInterval(timer);
  }, [endMs]);

  const isUrgent = time.diff > 0 && time.diff < 24 * 3600 * 1000;
  const isClosed = time.diff === 0;

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-lg border px-3.5 py-2 font-mono text-xs transition-colors ${
        isClosed
          ? "border-[#666666]/50 bg-[#191919] text-[#A8A5A0]"
          : isUrgent
          ? "border-[#E32935]/70 bg-[#A71924]/20 text-[#F2F0EC]"
          : "border-white/10 bg-[#111111] text-[#F2F0EC]"
      }`}
    >
      {isUrgent ? (
        <AlertTriangle
          className="h-4 w-4 text-[#E32935] shrink-0 animate-pulse"
          aria-hidden="true"
        />
      ) : (
        <Clock
          className="h-4 w-4 text-[#36B56B] shrink-0"
          aria-hidden="true"
        />
      )}

      {isClosed ? (
        <span>PERIODE DITUTUP (MENUNGGU RESET JUMAT)</span>
      ) : (
        <div className="flex items-center gap-1.5 tabular-nums">
          {!compact && (
            <span className="text-[#A8A5A0] hidden sm:inline">DEADLINE:</span>
          )}
          <span className="font-bold text-[#F2F0EC]">{time.days}H</span>
          <span className="text-[#666666]">:</span>
          <span className="font-bold text-[#F2F0EC]">{pad(time.hours)}J</span>
          <span className="text-[#666666]">:</span>
          <span className="font-bold text-[#F2F0EC]">{pad(time.minutes)}M</span>
          <span className="text-[#666666]">:</span>
          <span
            className={`font-bold ${
              isUrgent ? "text-[#E32935]" : "text-[#36B56B]"
            }`}
          >
            {pad(time.seconds)}D
          </span>
        </div>
      )}
    </div>
  );
}
