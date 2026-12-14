"use client";

/**
 * Command palette dashboard (Ctrl/Cmd+K).
 *
 * - Lompat ke halaman dashboard (menghormati daftar nav yang sudah
 *   difilter per role oleh DashboardShell).
 * - Cari member lewat GET /api/members?q=… — endpoint itu publik untuk
 *   field dasar dan hanya menambah privateNotes bagi sesi login;
 *   palette ini sengaja hanya membaca + menampilkan rpNickname.
 * - Aksi cepat hanya berupa tautan (antrean review, catat setoran,
 *   inventory). Tidak ada aksi destruktif satu klik.
 * - Keyboard: ↑/↓ pindah, Enter buka, Esc tutup, Tab terkurung di
 *   dialog (input ↔ tombol tutup). Fokus kembali ke pemicu saat tutup.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  CornerDownLeft,
  Package,
  PlusCircle,
  Search,
  User,
  X,
} from "lucide-react";

export interface PaletteNavItem {
  href: string;
  label: string;
}

interface PaletteEntry {
  key: string;
  label: string;
  hint: string;
  href: string;
  group: "Aksi Cepat" | "Halaman" | "Member";
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_ACTIONS: PaletteEntry[] = [
  {
    key: "quick-review",
    label: "Antrean Review Setoran",
    hint: "Verifikasi setoran yang menunggu",
    href: "/dashboard/contributions#antrean-review",
    group: "Aksi Cepat",
    icon: CheckSquare,
  },
  {
    key: "quick-record",
    label: "Catat Setoran",
    hint: "Formulir catat setoran member",
    href: "/dashboard/contributions#catat-setoran",
    group: "Aksi Cepat",
    icon: PlusCircle,
  },
  {
    key: "quick-inventory",
    label: "Inventory Brangkas",
    hint: "Lihat stok dan transaksi inventory",
    href: "/dashboard/inventory",
    group: "Aksi Cepat",
    icon: Package,
  },
];

const MAX_MEMBERS = 8;

export function CommandPalette({
  open,
  onClose,
  navItems,
}: {
  open: boolean;
  onClose: () => void;
  navItems: PaletteNavItem[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [memberNames, setMemberNames] = useState<Array<{ id: string; rpNickname: string }>>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const restoreFocusRef = useRef<Element | null>(null);

  // Reset state tiap kali dibuka (pola "adjust state during render").
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setMemberNames([]);
      setSearchFailed(false);
      setSearching(false);
    }
  }

  // Fokus saat dibuka; kembalikan fokus saat ditutup.
  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement;
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(raf);
      const target = restoreFocusRef.current;
      if (target instanceof HTMLElement) target.focus();
      restoreFocusRef.current = null;
    };
  }, [open ]);

  // Cari member (debounce + abort). Hanya nama yang disimpan/ditampilkan.
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) return; // hasil lama disembunyikan secara turunan
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/members?status=ACTIVE&q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const members = Array.isArray(data.members) ? data.members : [];
        setMemberNames(
          members
            .filter(
              (m: unknown): m is { id: string; rpNickname: string } =>
                typeof m === "object" &&
                m !== null &&
                typeof (m as { id?: unknown }).id === "string" &&
                typeof (m as { rpNickname?: unknown }).rpNickname === "string"
            )
            .slice(0, MAX_MEMBERS)
            .map((m: { id: string; rpNickname: string }) => ({
              id: m.id,
              rpNickname: m.rpNickname,
            }))
        );
        setSearchFailed(false);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setMemberNames([]);
          setSearchFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const matches = (text: string) => !q || text.toLowerCase().includes(q);
    const pages: PaletteEntry[] = navItems
      .filter((item) => matches(item.label))
      .map((item) => ({
        key: `page-${item.href}`,
        label: item.label,
        hint: item.href,
        href: item.href,
        group: "Halaman" as const,
        icon: Search,
      }));
    const members: PaletteEntry[] =
      q.length < 2 ? [] : memberNames.map((m) => ({
      key: `member-${m.id}`,
      label: m.rpNickname,
      hint: "Member — buka daftar member",
      href: "/dashboard/members",
      group: "Member" as const,
      icon: User,
    }));
    return [
      ...QUICK_ACTIONS.filter((a) => matches(`${a.label} ${a.hint}`)),
      ...pages,
      ...members,
    ];
  }, [query, navItems, memberNames]);

  // Indeks aktif ter-clamp secara turunan saat hasil berubah.
  const clampedActive =
    entries.length === 0 ? 0 : Math.min(activeIndex, entries.length - 1);

  // Gulir opsi aktif ke dalam pandangan.
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-palette-index="${clampedActive}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [clampedActive]);

  const go = useCallback(
    (entry: PaletteEntry | undefined) => {
      if (!entry) return;
      onClose();
      router.push(entry.href);
    },
    [onClose, router]
  );

  if (!open) return null;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex(
        entries.length === 0 ? 0 : (clampedActive + 1) % entries.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        entries.length === 0
          ? 0
          : (clampedActive - 1 + entries.length) % entries.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(entries[clampedActive]);
    } else if (e.key === "Tab") {
      // Focus trap sederhana: hanya input dan tombol tutup yang tabbable.
      e.preventDefault();
      if (document.activeElement === closeRef.current) {
        inputRef.current?.focus();
      } else {
        closeRef.current?.focus();
      }
    }
  }

  let lastGroup: PaletteEntry["group"] | null = null;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center bg-black/80 p-4 pt-[10vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Palet perintah dashboard"
        onKeyDown={onKeyDown}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-[#A71924]/70 bg-[#141414] shadow-[0_24px_64px_rgba(0,0,0,0.7)]"
      >
        <div className="flex items-center gap-3 border-b border-[#2E2C2B] px-4">
          <Search className="h-4 w-4 shrink-0 text-[#E32935]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Cari halaman, aksi, atau nama member…"
            aria-label="Cari halaman, aksi cepat, atau member"
            role="combobox"
            aria-expanded={entries.length > 0}
            aria-controls="command-palette-list"
            aria-activedescendant={
              entries[clampedActive]
                ? `command-palette-option-${clampedActive}`
                : undefined
            }
            autoComplete="off"
            className="min-h-[52px] min-w-0 flex-1 bg-transparent text-sm text-[#F2EFE9] outline-none placeholder:text-[#9E9A97]"
          />
          <kbd className="hidden shrink-0 rounded border border-[#524E4C] bg-[#191919] px-1.5 py-0.5 font-mono text-[10px] text-[#9E9A97] sm:inline">
            ESC
          </kbd>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup palet perintah"
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded border border-[#524E4C] bg-[#191919] text-[#F2EFE9] hover:border-[#E32935]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul
          ref={listRef}
          id="command-palette-list"
          role="listbox"
          aria-label="Hasil palet perintah"
          className="max-h-[55vh] overflow-y-auto p-2"
        >
          {entries.map((entry, index) => {
            const Icon = entry.icon;
            const showGroup = entry.group !== lastGroup;
            lastGroup = entry.group;
            const active = index === clampedActive;
            return (
              <React.Fragment key={entry.key}>
                {showGroup && (
                  <li
                    aria-hidden="true"
                    className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#FF6B73]"
                  >
                    {entry.group}
                  </li>
                )}
                <li
                  id={`command-palette-option-${index}`}
                  data-palette-index={index}
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => go(entry)}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded px-3 py-2 ${
                    active
                      ? "border border-[#A71924] bg-[#410005] text-[#F2EFE9]"
                      : "border border-transparent text-[#9E9A97]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{entry.label}</span>
                    <span className="block truncate font-mono text-[11px] text-[#9E9A97]">
                      {entry.hint}
                    </span>
                  </span>
                  {active && (
                    <CornerDownLeft
                      className="h-3.5 w-3.5 shrink-0 text-[#FF6B73]"
                      aria-hidden="true"
                    />
                  )}
                </li>
              </React.Fragment>
            );
          })}
          {entries.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-[#9E9A97]">
              Tidak ada hasil untuk “{query.trim()}”.
            </li>
          )}
        </ul>

        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#2E2C2B] px-4 py-2.5 font-mono text-[10px] text-[#9E9A97]"
        >
          <span>↑↓ pilih • Enter buka • Esc tutup</span>
          {searching && query.trim().length >= 2 && <span>Mencari member…</span>}
          {searchFailed && query.trim().length >= 2 && (
            <span className="text-[#FF6B73]">Pencarian member gagal.</span>
          )}
          {!searching && query.trim().length === 1 && (
            <span>Ketik minimal 2 huruf untuk cari member.</span>
          )}
        </div>
      </div>
    </div>
  );
}
