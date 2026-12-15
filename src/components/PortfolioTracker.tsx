"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { TRACKED_PATHS } from "@/lib/portfolio-analytics-shared";

const SESSION_KEY = "051-visitor-session";

function sessionId(): string {
  try {
    let id = window.localStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return "anonymous-session";
  }
}

export function trackPortfolioEvent(type: string, path: string): void {
  try {
    const payload = JSON.stringify({
      type,
      path,
      sessionId: sessionId(),
      referrer: document.referrer || null,
      language: navigator.language,
      screenWidth: window.innerWidth,
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/portfolio/track",
        new Blob([payload], { type: "application/json" })
      );
    } else {
      void fetch("/api/portfolio/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    // Analytics must never break the page.
  }
}

function clickType(href: string): string | null {
  if (href.includes("discord.gg") || href.includes("discord.com")) return "click_discord";
  if (href.startsWith("/join")) return "click_join";
  if (href.startsWith("/portofolio/act")) return "click_act";
  if (href.startsWith("/portofolio/bloodline")) return "click_bloodline";
  if (href.startsWith("/brangkas") || href.startsWith("/akses")) return "click_member";
  if (href.startsWith("/portofolio")) return "click_portfolio";
  return null;
}

/** Pageviews + CTA clicks on public portfolio surfaces only. */
export function PortfolioTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!(TRACKED_PATHS as readonly string[]).includes(pathname)) return;
    trackPortfolioEvent("pageview", pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(TRACKED_PATHS as readonly string[]).includes(pathname)) return;
      const anchor = (event.target as HTMLElement).closest("a");
      const href = anchor?.getAttribute("href");
      if (!href) return;
      const type = clickType(href);
      if (type) trackPortfolioEvent(type, pathname);
    };
    const onAudio = () => {
      if ((TRACKED_PATHS as readonly string[]).includes(pathname)) {
        trackPortfolioEvent("audio_start", pathname);
      }
    };
    document.addEventListener("click", onClick);
    window.addEventListener("051-audio-start", onAudio);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("051-audio-start", onAudio);
    };
  }, [pathname]);

  return null;
}
