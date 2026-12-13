"use client";

import React, { useEffect, useState } from "react";
import { animate, useMotionValue } from "motion/react";

interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  durationSec?: number;
}

export function AnimatedNumber({
  value,
  suffix = "",
  durationSec = 0.75,
}: AnimatedNumberProps) {
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: durationSec,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, durationSec, mv]);

  return (
    <span>
      {display.toLocaleString("id-ID")}
      {suffix}
    </span>
  );
}
