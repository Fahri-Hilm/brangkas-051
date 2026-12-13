"use client";

import React, { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "motion/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export const GSAP_EASES = {
  smooth: "power3.out",
  expo: "expo.out",
  snap: "back.out(1.4)",
  out: "power2.out",
  inOut: "power3.inOut",
} as const;

interface TextRevealProps {
  children: React.ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span" | "div";
  delayMs?: number;
  y?: number;
  blur?: number;
  duration?: number;
}

export function TextReveal({
  children,
  className = "",
  as = "p",
  delayMs = 0,
  y = 22,
  blur = 6,
  duration = 0.85,
}: TextRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      gsap.fromTo(
        ref.current,
        { opacity: 0, y, filter: `blur(${blur}px)` },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration,
          delay: delayMs / 1000,
          ease: GSAP_EASES.smooth,
          clearProps: "filter,transform",
        }
      );
    },
    { scope: ref, dependencies: [reduced, delayMs, y, blur, duration] }
  );

  const Tag = as;
  return (
    <Tag ref={ref as React.RefObject<never>} className={className}>
      {children}
    </Tag>
  );
}

interface RevealOnScrollProps {
  children: React.ReactNode;
  className?: string;
  y?: number;
  delayMs?: number;
  duration?: number;
  scrub?: boolean | number;
  staggerChildren?: string;
}

export function RevealOnScroll({
  children,
  className = "",
  y = 28,
  delayMs = 0,
  duration = 0.75,
  scrub = false,
  staggerChildren,
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      const target = staggerChildren
        ? ref.current.querySelectorAll(staggerChildren)
        : ref.current;

      if (scrub) {
        gsap.fromTo(
          target,
          { opacity: 0, y },
          {
            opacity: 1,
            y: 0,
            stagger: staggerChildren ? 0.08 : 0,
            ease: GSAP_EASES.out,
            scrollTrigger: {
              trigger: ref.current,
              start: "top 90%",
              end: "top 55%",
              scrub: typeof scrub === "number" ? scrub : true,
            },
          }
        );
        return;
      }

      gsap.fromTo(
        target,
        { opacity: 0, y },
        {
          opacity: 1,
          y: 0,
          duration,
          delay: delayMs / 1000,
          stagger: staggerChildren ? 0.08 : 0,
          ease: GSAP_EASES.smooth,
          clearProps: "transform",
          scrollTrigger: {
            trigger: ref.current,
            start: "top 88%",
            once: true,
          },
        }
      );
    },
    { scope: ref, dependencies: [reduced, y, delayMs, duration, scrub, staggerChildren] }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

interface ParallaxProps {
  children: React.ReactNode;
  speed?: number;
  className?: string;
  scale?: boolean;
}

export function Parallax({
  children,
  speed = 0.25,
  className = "",
  scale = false,
}: ParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      gsap.fromTo(
        ref.current,
        { y: `${speed * 24}px`, scale: 1 },
        {
          y: `${-speed * 48}px`,
          scale: scale ? 1.04 : 1,
          ease: "none",
          scrollTrigger: {
            trigger: ref.current,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    },
    { scope: ref, dependencies: [reduced, speed, scale] }
  );

  return (
    <div ref={ref} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
}

interface MagneticProps {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}

export function Magnetic({
  children,
  strength = 0.28,
  className = "",
}: MagneticProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      const el = ref.current;
      const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: GSAP_EASES.smooth });
      const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: GSAP_EASES.smooth });

      function onMove(e: MouseEvent) {
        const rect = el.getBoundingClientRect();
        const nx = (e.clientX - (rect.left + rect.width / 2)) * strength;
        const ny = (e.clientY - (rect.top + rect.height / 2)) * strength;
        xTo(nx);
        yTo(ny);
      }

      function onLeave() {
        xTo(0);
        yTo(0);
      }

      el.addEventListener("mousemove", onMove);
      el.addEventListener("mouseleave", onLeave);

      return () => {
        el.removeEventListener("mousemove", onMove);
        el.removeEventListener("mouseleave", onLeave);
      };
    },
    { scope: ref, dependencies: [reduced, strength] }
  );

  return (
    <div ref={ref} className={`inline-block ${className}`}>
      {children}
    </div>
  );
}
