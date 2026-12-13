"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { OfficialLogo } from "./OfficialLogo";
import { EmberCanvas } from "./EmberCanvas";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 260,
      damping: 24,
    },
  },
};

export function HeroSection() {
  return (
    <section className="relative overflow-hidden hero-atmosphere border-b border-white/10">
      <EmberCanvas />
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:py-24">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col items-center text-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mb-8"
          >
            <OfficialLogo size="hero" withStage />
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="font-display text-xs sm:text-sm tracking-[0.35em] text-[#E32935] uppercase mb-2"
          >
            051 FAMILY MANAGEMENT
          </motion.p>

          <motion.h1
            variants={itemVariants}
            className="font-blackletter text-4xl sm:text-6xl md:text-7xl tracking-wide text-[#F2F0EC] mb-4"
          >
            Sex Money Murder
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="font-display text-sm sm:text-base tracking-[0.26em] text-[#999999] uppercase max-w-xl mb-8"
          >
            ONE FAMILY. ONE RESPONSIBILITY. ONE IDENTITY.
          </motion.p>

          <motion.div
            variants={itemVariants}
            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full max-w-md sm:max-w-none"
          >
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              <Link
                href="/members"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded bg-[#A71924] px-6 py-3.5 min-h-[48px] font-display text-sm tracking-[0.16em] text-[#F2F0EC] hover:bg-[#E32935] transition-colors shadow-lg shadow-[#A71924]/25"
              >
                ENTER THE FAMILY PORTAL
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.div>

            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              <Link
                href="/contributions"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded border border-white/20 bg-[#191919] px-6 py-3.5 min-h-[48px] font-display text-sm tracking-[0.16em] text-[#F2F0EC] hover:border-[#A71924] hover:bg-[#222222] transition-colors"
              >
                VIEW CONTRIBUTIONS
              </Link>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
