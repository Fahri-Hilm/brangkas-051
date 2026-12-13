"use client";

import React, { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "motion/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  durationSec?: number;
}

export function AnimatedNumber({
  value,
  suffix = "",
  durationSec = 1.05,
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useGSAP(
    () => {
      if (reduced || !ref.current) {
        setDisplay(value);
        return;
      }

      const counter = { val: 0 };
      gsap.to(counter, {
        val: value,
        duration: durationSec,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ref.current,
          start: "top 95%",
          once: true,
        },
        onUpdate: () => {
          setDisplay(Math.round(counter.val));
        },
      });
    },
    { scope: ref, dependencies: [value, durationSec, reduced] }
  );

  return (
    <span ref={ref}>
      {display.toLocaleString("id-ID")}
      {suffix}
    </span>
  );
}
