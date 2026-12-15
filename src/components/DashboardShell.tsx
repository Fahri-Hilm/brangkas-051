"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  Package,
  DollarSign,
  Award,
  FileBarChart,
  Megaphone,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Search,
  UserRoundPlus,
  ScanLine,
  Radar,
} from "lucide-react";
import type { RoleName } from "@/generated/prisma/client";
import { AnimatePresence, motion } from "motion/react";
import { OfficialLogo } from "./OfficialLogo";
import { EmberCanvas } from "./EmberCanvas";
import { ToastProvider } from "./Toast";
import { EffectsToggle } from "./EffectsToggle";
import { CommandPalette } from "./CommandPalette";
import {
  EMPTY_DASHBOARD_BADGES,
  badgeForNavHref,
  type DashboardBadges,
} from "@/lib/dashboard-badges";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const PRIVATE_NAV: NavItem[] = [
  { href: "/dashboard", label: "OVERVIEW", icon: LayoutDashboard },
  { href: "/dashboard/members", label: "MEMBER", icon: Users },
  { href: "/dashboard/contributions", label: "SETORAN", icon: CheckSquare },
  { href: "/dashboard/inventory", label: "INVENTORY", icon: Package },
  { href: "/dashboard/transactions", label: "TRANSAKSI", icon: DollarSign },
  { href: "/dashboard/xp-ranks", label: "XP & RANK", icon: Award },
  { href: "/dashboard/reports", label: "LAPORAN", icon: FileBarChart },
  { href: "/dashboard/applications", label: "LAMARAN", icon: UserRoundPlus },
  { href: "/dashboard/scan", label: "SCAN BRANGKAS", icon: ScanLine },
  { href: "/dashboard/data", label: "WAR ROOM DATA", icon: Radar },
  { href: "/dashboard/announcements", label: "PENGUMUMAN", icon: Megaphone, ownerOnly: true },
  { href: "/dashboard/audit-logs", label: "AUDIT LOG", icon: ScrollText, ownerOnly: true },
  { href: "/dashboard/settings", label: "PENGATURAN", icon: Settings, ownerOnly: true },
];

/** Rute utama bottom nav mobile; sisanya lewat tombol Menu (drawer). */
const BOTTOM_NAV_HREFS = [
  "/dashboard",
  "/dashboard/contributions",
  "/dashboard/members",
  "/dashboard/inventory",
];

function NavBadgeChip({ href, badges }: { href: string; badges: DashboardBadges }) {
  const badge = badgeForNavHref(href, badges);
  if (!badge) return null;
  return (
    <span
      role="status"
      aria-label={badge.ariaLabel}
      title={badge.ariaLabel}
      className="relative z-10 ml-auto inline-flex min-w-[20px] items-center justify-center rounded bg-[#E32935] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white shadow-[0_0_10px_rgba(227,41,53,0.55)]"
    >
      <span aria-hidden="true">{badge.count > 99 ? "99+" : badge.count}</span>
    </span>
  );
}

export function DashboardShell({
  user,
  badges = EMPTY_DASHBOARD_BADGES,
  children,
}: {
  user: { displayName: string; role: RoleName; username: string };
  badges?: DashboardBadges;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Ctrl/Cmd+K membuka/menutup command palette dari mana pun di dashboard.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleNav = PRIVATE_NAV.filter(
    (item) => !item.ownerOnly || user.role === "OWNER"
  );

  const bottomNav = BOTTOM_NAV_HREFS.flatMap((href) => {
    const item = visibleNav.find((nav) => nav.href === href);
    return item ? [item] : [];
  });

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <ToastProvider>
    <div className="dashboard relative min-h-screen flex flex-col lg:flex-row">
      {/* Immersive ember field behind content (previous animation system) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 lg:left-60 z-0 opacity-60"
      >
        <EmberCanvas />
      </div>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 z-20 border-r border-[#2E2C2B] bg-[#141414]/95">
        <div className="relative flex flex-col items-center gap-2 px-5 pt-7 pb-5 border-b border-[#2E2C2B] overflow-visible">
          <OfficialLogo size="md" withStage />
          <div className="text-center min-w-0">
            <p className="font-display text-base tracking-[0.18em] uppercase truncate">
              BRANGKAS 051
            </p>
            <p className="font-mono text-[10px] text-[#FF6B73] uppercase tracking-[0.2em]">
              {user.role} PORTAL
            </p>
          </div>
        </div>

        <div className="px-3 pt-4">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-haspopup="dialog"
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded border border-[#524E4C] bg-[#191919] px-3 py-2 text-left font-mono text-[11px] text-[#9E9A97] transition-colors hover:border-[#A71924] hover:text-[#F2EFE9]"
          >
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="flex-1">Cari / lompat ke…</span>
            <kbd className="rounded border border-[#524E4C] px-1.5 py-0.5 text-[10px]">
              Ctrl K
            </kbd>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center gap-3 rounded px-3 py-2.5 min-h-[40px] text-xs font-display tracking-[0.14em] transition-colors ${
                  active
                    ? "text-[#F2EFE9]"
                    : "text-[#9E9A97] hover:bg-[#222222] hover:text-[#F2EFE9]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dash-nav-active"
                    aria-hidden="true"
                    className="absolute inset-0 rounded bg-[#410005] border border-[#A71924] border-l-4 border-l-[#E32935] shadow-[0_0_18px_rgba(227,41,53,0.35)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" />
                <span className="relative z-10">{item.label}</span>
                <NavBadgeChip href={item.href} badges={badges} />
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#2E2C2B] p-4 space-y-2.5">
          <div className="dash-glow-card rounded bg-[#191919] px-3 py-2">
            <p className="text-xs font-medium text-[#F2EFE9] truncate">
              {user.displayName}
            </p>
            <p className="font-mono text-[10px] text-[#9E9A97]">
              @{user.username} • {user.role}
            </p>
          </div>
          <EffectsToggle className="w-full justify-center" />
          <div className="flex gap-2">
            <Link
              href="/"
              className="flex-1 flex items-center justify-center gap-1.5 rounded border border-[#524E4C] bg-[#191919] py-2 font-mono text-[11px] text-[#9E9A97] hover:text-[#F2EFE9]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Public
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-1.5 rounded border border-[#A71924]/50 bg-[#A71924]/15 py-2 font-mono text-[11px] text-[#F2EFE9] hover:bg-[#A71924]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#2E2C2B] bg-[#141414]/95 px-5">
        <div className="flex items-center gap-3">
          <OfficialLogo size="sm" withStage className="shrink-0" />
          <div>
            <p className="font-display text-sm tracking-[0.14em] uppercase">
              BRANGKAS 051
            </p>
            <p className="font-mono text-[10px] text-[#FF6B73]">{user.role}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-haspopup="dialog"
          aria-label="Buka palet perintah (cari halaman atau member)"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-[#524E4C] bg-[#191919] p-2.5 text-[#9E9A97] hover:text-[#F2EFE9]"
        >
          <Search className="h-5 w-5" aria-hidden="true" />
        </button>
        <EffectsToggle />
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded border border-[#524E4C] bg-[#191919] p-2.5 min-h-[44px] min-w-[44px]"
          aria-label="Buka/tutup menu dashboard"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence initial={false}>
      {mobileOpen && (
        <motion.div
          key="mobile-drawer"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="lg:hidden relative z-30 overflow-hidden border-b border-[#2E2C2B] bg-[#141414]/95 px-4 py-4 space-y-1.5"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded px-3.5 py-3 min-h-[44px] font-display text-sm tracking-[0.14em] ${
                  active
                    ? "bg-[#410005] text-[#F2EFE9] border border-[#A71924] border-l-4 border-l-[#E32935]"
                    : "text-[#9E9A97] hover:bg-[#191919]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                <NavBadgeChip href={item.href} badges={badges} />
              </Link>
            );
          })}
          <div className="pt-3 flex gap-2">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex-1 flex items-center justify-center gap-1.5 rounded border border-[#524E4C] bg-[#191919] py-3 min-h-[44px] font-mono text-xs"
            >
              <ExternalLink className="h-4 w-4" />
              Public
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-1.5 rounded bg-[#A71924] py-3 min-h-[44px] font-mono text-xs"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="relative z-10 flex-1 lg:pl-60 min-w-0">
        <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile bottom nav: rute utama + Menu membuka drawer lengkap.
          Desktop tidak berubah (lg:hidden, sidebar tetap). */}
      <nav
        aria-label="Navigasi utama dashboard"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#2E2C2B] bg-[#141414]/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {bottomNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const badge = badgeForNavHref(item.href, badges);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={
                  badge ? `${item.label} — ${badge.ariaLabel}` : item.label
                }
                onClick={() => setMobileOpen(false)}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 font-display text-[10px] tracking-[0.12em] ${
                  active
                    ? "bg-[#410005] text-[#F2EFE9] shadow-[inset_0_2px_0_#E32935]"
                    : "text-[#9E9A97]"
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {badge && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-3 -top-2 inline-flex min-w-[18px] items-center justify-center rounded bg-[#E32935] px-1 py-0.5 font-mono text-[9px] font-bold leading-none text-white shadow-[0_0_10px_rgba(227,41,53,0.55)]"
                    >
                      {badge.count > 99 ? "99+" : badge.count}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">
                  {item.href === "/dashboard" ? "OVERVIEW" : item.label}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileOpen((v) => !v);
              window.scrollTo({
                top: 0,
                behavior:
                  document.documentElement.classList.contains(
                    "reduce-effects"
                  ) ||
                  window.matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "auto"
                    : "smooth",
              });
            }}
            aria-expanded={mobileOpen}
            aria-label="Menu dashboard lainnya"
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 font-display text-[10px] tracking-[0.12em] ${
              mobileOpen ? "bg-[#410005] text-[#F2EFE9]" : "text-[#9E9A97]"
            }`}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
            MENU
          </button>
        </div>
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navItems={visibleNav.map(({ href, label }) => ({ href, label }))}
      />
    </div>
    </ToastProvider>
  );
}
