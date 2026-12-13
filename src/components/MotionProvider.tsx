"use client";

import React from "react";
import { MotionConfig, motion, useScroll, useSpring } from "motion/react";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#A71924] via-[#E32935] to-[#F2F0EC]"
        style={{ scaleX }}
      />
      {children}
    </MotionConfig>
  );
}
