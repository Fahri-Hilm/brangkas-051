"use client";

import React, { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { OfficialLogo } from "./OfficialLogo";
import { EmberCanvas } from "./EmberCanvas";
import { Magnetic } from "./SceneMotion";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export interface HeroStatusItem {
  label: string;
  value: string;
}

export function HeroSection({
  statusItems = [],
  tickerItems = [],
}: {
  statusItems?: HeroStatusItem[];
  tickerItems?: string[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      if (reduced || !sectionRef.current) return;

      // 1. Cinematic entrance timeline
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.fromTo(
        ".hero-emblem",
        { opacity: 0, scale: 0.9, filter: "blur(8px)" },
        {
          opacity: 1,
          scale: 1,
          filter: "blur(0px)",
          duration: 0.85,
          clearProps: "filter,transform",
        }
      )
        .fromTo(
          ".hero-kicker",
          { opacity: 0, y: 16, filter: "blur(4px)" },
          {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 0.6,
            clearProps: "filter,transform",
          },
          "-=0.45"
        )
        .fromTo(
          ".hero-headline",
          { opacity: 0, y: 26, filter: "blur(8px)" },
          {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 0.8,
            clearProps: "filter,transform",
          },
          "-=0.4"
        )
        .fromTo(
          ".hero-tagline",
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.6, clearProps: "transform" },
          "-=0.45"
        )
        .fromTo(
          ".hero-cta-item",
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            stagger: 0.1,
            clearProps: "transform",
          },
          "-=0.35"
        );

      // 2. Scrub scroll atmospheric glow & subtle depth parallax
      gsap.to(".hero-scroll-glow", {
        opacity: 0.85,
        scale: 1.18,
        y: 60,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });

      gsap.to(".hero-emblem-parallax", {
        y: -28,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    },
    { scope: sectionRef, dependencies: [reduced] }
  );

  return (
    <section
      ref={sectionRef}
      className="pub-hero relative overflow-hidden border-b border-[#A71924]/40"
    >
      {/* Scrub-driven atmospheric crimson glow */}
      <div
        aria-hidden="true"
        className="hero-scroll-glow pointer-events-none absolute left-1/2 top-1/3 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-45"
        style={{
          background:
            "radial-gradient(circle, rgba(227, 41, 53, 0.24) 0%, rgba(167, 25, 36, 0.08) 50%, transparent 72%)",
          filter: "blur(48px)",
        }}
      />

      <EmberCanvas />

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:py-24">
        <div className="flex flex-col items-center text-center">
          <div className="hero-emblem hero-emblem-parallax mb-8">
            <OfficialLogo size="hero" withStage />
          </div>

          <p className="hero-kicker font-mono text-xs sm:text-sm tracking-[0.35em] text-[#FF6B73] uppercase mb-2">
            Portal Publik — Brangkas 051
          </p>

          <h1 className="hero-headline pub-giant font-display text-[#F2EFE9] mb-4">
            051 Sex Money <span className="pub-outline-text">Murder</span>
          </h1>

          <p className="hero-tagline font-display text-sm sm:text-base tracking-[0.26em] text-[#B8B3AE] uppercase max-w-xl mb-8">
            ONE FAMILY. ONE RESPONSIBILITY. ONE IDENTITY.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full max-w-md sm:max-w-none">
            <div className="hero-cta-item">
              <Magnetic strength={0.22} className="w-full sm:w-auto">
                <Link
                  href="/members"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded bg-[#A71924] px-6 py-3.5 min-h-[48px] font-display text-sm tracking-[0.16em] text-[#F2F0EC] hover:bg-[#E32935] transition-colors shadow-lg shadow-[#A71924]/25"
                >
                  LIHAT ROSTER
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Magnetic>
            </div>

            <div className="hero-cta-item">
              <Magnetic strength={0.22} className="w-full sm:w-auto">
                <Link
                  href="/rules"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded border border-white/20 bg-[#191919] px-6 py-3.5 min-h-[48px] font-display text-sm tracking-[0.16em] text-[#F2F0EC] hover:border-[#A71924] hover:bg-[#222222] transition-colors"
                >
                  ATURAN SETORAN
                </Link>
              </Magnetic>
            </div>
          </div>
        </div>
      </div>

      {statusItems.length > 0 && (
        <div className="relative z-10 border-t border-[#A71924]/40 bg-[#0D0D0D]/80">
          <dl className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
            {statusItems.map((item) => (
              <div
                key={item.label}
                className="border-r border-[#2E2C2B] px-4 py-3 last:border-r-0 sm:px-6"
              >
                <dt className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">
                  {item.label}
                </dt>
                <dd className="font-mono mt-0.5 truncate text-sm font-bold text-[#F2EFE9] sm:text-base">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {tickerItems.length > 0 && (
        <div
          className="pub-marquee relative z-10 overflow-hidden border-t border-[#2E2C2B] bg-[#141414] py-2"
          aria-label="Setoran terverifikasi terbaru"
        >
          <div className="pub-marquee-track font-mono text-xs text-[#9E9A97]">
            {[0, 1].map((copy) => (
              <span key={copy} aria-hidden={copy === 1} className="flex shrink-0">
                {tickerItems.map((item, i) => (
                  <span key={i} className="whitespace-nowrap px-6">
                    <span className="font-semibold text-[#22C55E]">
                      [TERVERIFIKASI]
                    </span>{" "}
                    {item}
                    <span className="pl-6 text-[#A71924]">{"///"}</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
