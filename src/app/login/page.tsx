"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, ArrowLeft } from "lucide-react";
import { OfficialLogo } from "@/components/OfficialLogo";
import { EmberCanvas } from "@/components/EmberCanvas";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#080808] text-[#F2F0EC] hero-atmosphere grain-overlay flex flex-col items-center justify-center px-4 py-10">
      <EmberCanvas />
      <div className="relative z-10 w-full max-w-md rounded-xl bg-[#111111]/95 red-accent-border p-6 sm:p-8 shadow-[0_24px_64px_rgba(167,25,36,0.35)] animate-fade-up">
        <div className="flex flex-col items-center text-center mb-6">
          <OfficialLogo size="lg" withStage className="mb-4" />
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#E32935]">
            RESTRICTED ACCESS
          </p>
          <h1 className="font-display text-2xl tracking-wider uppercase mt-1">
            051 Admin Portal
          </h1>
          <p className="text-xs text-[#B8B3AE] mt-1">
            Owner &amp; Bendahara Authentication Only
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded border border-[#D94B4B]/50 bg-[#D94B4B]/10 px-3.5 py-2.5 text-xs text-[#D94B4B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block font-mono text-xs uppercase tracking-wider text-[#B8B3AE] mb-1.5"
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded bg-[#191919] border border-white/15 px-3.5 py-2.5 min-h-[44px] text-sm text-[#F2F0EC] focus:border-[#A71924] focus:outline-none"
              placeholder="owner051 / bendahara051"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block font-mono text-xs uppercase tracking-wider text-[#B8B3AE] mb-1.5"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded bg-[#191919] border border-white/15 px-3.5 py-2.5 min-h-[44px] text-sm text-[#F2F0EC] focus:border-[#A71924] focus:outline-none"
              placeholder="••••••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded bg-[#A71924] px-4 py-3 min-h-[48px] font-display text-sm tracking-[0.16em] uppercase text-[#F2F0EC] hover:bg-[#E32935] disabled:opacity-50 transition-colors"
          >
            <Lock className="h-4 w-4" />
            {loading ? "AUTHENTICATING..." : "SIGN IN"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[#B8B3AE] hover:text-[#F2F0EC] min-h-[40px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Public Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
