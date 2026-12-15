"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Menu,
  X,
  Shield,
  Home,
  Users,
  CheckSquare,
  Package,
  Trophy,
  Lock,
  LayoutGrid,
} from "lucide-react";
import { OfficialLogo } from "./OfficialLogo";
import { isBrangkasPagePath } from "@/lib/member-gate";
import { PortfolioLangToggle, usePortfolioLang } from "./PortfolioLang";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D]";

/** Brangkas web: treasury only. Portfolio items live under /portofolio. */
const BRANGKAS_LINKS = [
  { href: "/brangkas", label: "BRANGKAS" },
  { href: "/members", label: "MEMBER" },
  { href: "/contributions", label: "SETORAN" },
  { href: "/inventory", label: "INVENTORY" },
  { href: "/leaderboard", label: "STANDINGS" },
  { href: "/rules", label: "ATURAN" },
  { href: "/portofolio", label: "PORTOFOLIO" },
];

/** Public portfolio: gang introduction, recruitment, showcase. */
const PORTFOLIO_LINK_HREFS = [
  { href: "/portofolio", key: "portfolio" },
  { href: "/portofolio/act", key: "act" },
  { href: "/portofolio/bloodline", key: "bloodline" },
  { href: "/hall-of-fame", key: "hall" },
  { href: "/join", key: "join" },
  { href: "/", key: "portal" },
] as const;

const MOBILE_BOTTOM_LINKS = [
  { href: "/brangkas", label: "BRANGKAS", icon: Home },
  { href: "/members", label: "MEMBERS", icon: Users },
  { href: "/contributions", label: "SETORAN", icon: CheckSquare },
  { href: "/inventory", label: "STOK", icon: Package },
  { href: "/leaderboard", label: "RANK", icon: Trophy },
];

export function PublicNav({
  variant = "brangkas",
}: {
  variant?: "brangkas" | "portofolio";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { copy } = usePortfolioLang();
  const links =
    variant === "portofolio"
      ? PORTFOLIO_LINK_HREFS.map((l) => ({ href: l.href, label: copy.nav[l.key] }))
      : BRANGKAS_LINKS;

  // Client-side second layer: after an OWNER code rotation, a stale gate
  // cookie passes middleware signature checks but must re-enter the code.
  useEffect(() => {
    if (!isBrangkasPagePath(pathname)) return;
    let cancelled = false;
    fetch("/api/member-gate", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.active && !data.authorized) {
          router.replace(`/akses?next=${encodeURIComponent(pathname)}`);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  async function lockDevice() {
    await fetch("/api/member-gate", { method: "DELETE" }).catch(
      () => undefined
    );
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[#A71924] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:text-[#F2F0EC]"
      >
        Lewati ke konten utama
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080808]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link
            href={variant === "portofolio" ? "/" : "/brangkas"}
            className={`flex items-center gap-3 min-h-[44px] rounded ${FOCUS_RING}`}
            aria-label={
              variant === "portofolio"
                ? "PORTFOLIO 051 Home"
                : "BRANGKAS 051 Home"
            }
          >
            <OfficialLogo size="sm" />
            <div className="leading-tight">
              <span className="block font-display text-base font-bold tracking-[0.14em] text-[#F2F0EC]">
                {variant === "portofolio" ? "PORTFOLIO 051" : "BRANGKAS 051"}
              </span>
              <span className="block font-mono text-[10px] tracking-[0.2em] text-[#E32935] uppercase">
                SEX MONEY MURDER
              </span>
            </div>
          </Link>

          {/* Desktop Nav with Motion layoutId spring pill */}
          <nav
            className="hidden lg:flex items-center gap-1"
            aria-label="Public Navigation"
          >
            {links.map((item) => {
              const active =
                item.href === "/" || item.href === "/brangkas" || item.href === "/portofolio"
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative px-3.5 py-2 min-h-[40px] inline-flex items-center text-xs font-display tracking-[0.14em] transition-colors rounded ${FOCUS_RING} ${
                    active
                      ? "text-[#F2F0EC]"
                      : "text-[#A8A5A0] hover:text-[#F2F0EC]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="public-nav-pill"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded bg-[#A71924]/25 border border-[#A71924]/60"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {variant === "portofolio" && <PortfolioLangToggle />}
            {variant === "brangkas" && (
              <>
                <Link
                  href="/"
                  className={`hidden sm:inline-flex items-center gap-2 rounded border border-white/15 bg-[#191919] px-3 py-2 min-h-[44px] font-display text-xs tracking-[0.12em] text-[#A8A5A0] hover:text-[#F2F0EC] transition-colors ${FOCUS_RING}`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  PORTAL
                </Link>
                <button
                  type="button"
                  onClick={lockDevice}
                  className={`hidden sm:inline-flex items-center gap-2 rounded border border-white/15 bg-[#191919] px-3 py-2 min-h-[44px] font-display text-xs tracking-[0.12em] text-[#A8A5A0] hover:text-[#F2F0EC] transition-colors ${FOCUS_RING}`}
                  aria-label="Kunci perangkat ini"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  KUNCI
                </button>
              </>
            )}
            {variant === "brangkas" && (
              <Link
                href="/dashboard"
                className={`hidden sm:inline-flex items-center gap-2 rounded border border-[#A71924]/60 bg-[#A71924]/20 px-3.5 py-2 min-h-[44px] font-display text-xs tracking-[0.12em] text-[#F2F0EC] hover:bg-[#A71924] transition-colors ${FOCUS_RING}`}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                LOGIN BENDAHARA
              </Link>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className={`inline-flex lg:hidden items-center justify-center rounded border border-white/15 bg-[#191919] p-2.5 min-h-[44px] min-w-[44px] text-[#F2F0EC] hover:border-[#A71924] ${FOCUS_RING}`}
              aria-label={
                drawerOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={drawerOpen}
            >
              {drawerOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer with AnimatePresence */}
        <AnimatePresence>
          {drawerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="lg:hidden overflow-hidden border-t border-white/10 bg-[#111111]"
            >
              <nav
                className="flex flex-col gap-2 px-4 py-4"
                aria-label="Mobile Navigation"
              >
                {links.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center justify-between rounded px-4 py-3 min-h-[44px] font-display text-sm tracking-[0.14em] ${FOCUS_RING} ${
                        active
                          ? "bg-[#A71924]/25 text-[#F2F0EC] border border-[#A71924]/60"
                          : "text-[#A8A5A0] hover:bg-[#191919] hover:text-[#F2F0EC]"
                      }`}
                    >
                      {item.label}
                      {active && (
                        <span
                          className="h-2 w-2 rounded-full bg-[#E32935]"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  );
                })}
                {variant === "brangkas" && (
                  <button
                    type="button"
                    onClick={lockDevice}
                    className={`flex items-center justify-center gap-2 rounded border border-white/15 bg-[#191919] px-4 py-3 min-h-[44px] font-display text-sm tracking-[0.14em] text-[#A8A5A0] ${FOCUS_RING}`}
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    KUNCI PERANGKAT
                  </button>
                )}
                {variant === "brangkas" && (
                  <Link
                    href="/dashboard"
                    onClick={() => setDrawerOpen(false)}
                    className={`mt-2 flex items-center justify-center gap-2 rounded bg-[#A71924] px-4 py-3 min-h-[44px] font-display text-sm tracking-[0.14em] text-[#F2F0EC] hover:bg-[#E32935] ${FOCUS_RING}`}
                  >
                    <Shield className="h-4 w-4" aria-hidden="true" />
                    LOGIN BENDAHARA
                  </Link>
                )}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Bottom Navigation Bar (brangkas area only) */}
      {variant === "brangkas" && (
      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden border-t border-white/10 bg-[#080808]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_BOTTOM_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-mono tracking-wider transition-colors ${FOCUS_RING} ${
                  active
                    ? "text-[#E32935]"
                    : "text-[#A8A5A0] hover:text-[#F2F0EC]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-bottom-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute top-0 left-3 right-3 h-[2px] rounded-full bg-[#E32935]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      )}
    </>
  );
}
