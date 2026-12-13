"use client";

import React, { useState } from "react";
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
  Film,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import type { RoleName } from "@/generated/prisma/client";
import { OfficialLogo } from "./OfficialLogo";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const PRIVATE_NAV: NavItem[] = [
  { href: "/dashboard", label: "OVERVIEW", icon: LayoutDashboard },
  { href: "/dashboard/members", label: "MEMBERS", icon: Users },
  { href: "/dashboard/contributions", label: "CONTRIBUTIONS", icon: CheckSquare },
  { href: "/dashboard/inventory", label: "INVENTORY", icon: Package },
  { href: "/dashboard/transactions", label: "TRANSACTIONS", icon: DollarSign },
  { href: "/dashboard/xp-ranks", label: "XP & RANK", icon: Award },
  { href: "/dashboard/reports", label: "REPORTS", icon: FileBarChart },
  { href: "/dashboard/portfolio", label: "PORTFOLIO ACT", icon: Film, ownerOnly: true },
  { href: "/dashboard/announcements", label: "ANNOUNCEMENTS", icon: Megaphone, ownerOnly: true },
  { href: "/dashboard/audit-logs", label: "AUDIT LOG", icon: ScrollText, ownerOnly: true },
  { href: "/dashboard/settings", label: "SETTINGS", icon: Settings, ownerOnly: true },
];

export function DashboardShell({
  user,
  children,
}: {
  user: { displayName: string; role: RoleName; username: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = PRIVATE_NAV.filter(
    (item) => !item.ownerOnly || user.role === "OWNER"
  );

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/10 bg-[#111111]">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-white/10">
          <OfficialLogo size="sm" />
          <div className="min-w-0">
            <p className="font-display text-sm tracking-[0.14em] uppercase truncate">
              BRANGKAS 051
            </p>
            <p className="font-mono text-[10px] text-[#E32935] uppercase">
              {user.role} PORTAL
            </p>
          </div>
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
                className={`flex items-center gap-3 rounded px-3 py-2.5 min-h-[40px] text-xs font-display tracking-[0.14em] transition-colors ${
                  active
                    ? "bg-[#A71924]/25 text-[#F2F0EC] border border-[#A71924]/60"
                    : "text-[#A8A5A0] hover:bg-white/5 hover:text-[#F2F0EC]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2.5">
          <div className="rounded bg-[#191919] px-3 py-2">
            <p className="text-xs font-medium text-[#F2F0EC] truncate">
              {user.displayName}
            </p>
            <p className="font-mono text-[10px] text-[#999999]">
              @{user.username} • {user.role}
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/"
              className="flex-1 flex items-center justify-center gap-1.5 rounded border border-white/15 bg-[#191919] py-2 font-mono text-[11px] text-[#999999] hover:text-[#F2F0EC]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Public
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-1.5 rounded border border-[#A71924]/50 bg-[#A71924]/15 py-2 font-mono text-[11px] text-[#F2F0EC] hover:bg-[#A71924]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-40 flex h-16 items-center justify-between border-b border-white/10 bg-[#111111]/95 backdrop-blur-md px-4">
        <div className="flex items-center gap-2.5">
          <OfficialLogo size="sm" />
          <div>
            <p className="font-display text-sm tracking-[0.14em] uppercase">
              051 ADMIN
            </p>
            <p className="font-mono text-[10px] text-[#E32935]">{user.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded border border-white/15 bg-[#191919] p-2.5 min-h-[44px] min-w-[44px]"
          aria-label="Toggle dashboard menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-b border-white/10 bg-[#111111] px-4 py-4 space-y-1.5">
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
                    ? "bg-[#A71924]/20 text-[#F2F0EC] border border-[#A71924]/50"
                    : "text-[#999999] hover:bg-[#191919]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 flex gap-2">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex-1 flex items-center justify-center gap-1.5 rounded border border-white/15 bg-[#191919] py-3 min-h-[44px] font-mono text-xs"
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
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
