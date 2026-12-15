"use client";

import React, { startTransition, useEffect, useState } from "react";
import { Settings, UserPlus } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { MemberGateSettings } from "@/components/MemberGateSettings";
import { PortfolioAudioSettings } from "@/components/PortfolioAudioSettings";
import { PortfolioContentSettings } from "@/components/PortfolioContentSettings";

interface SettingRow {
  id: string;
  key: string;
  value: string;
  description: string | null;
}

interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
  isActive: boolean;
  role: { name: string };
}

export default function DashboardSettingsPage() {
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"BENDAHARA" | "OWNER">("BENDAHARA");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    const res = await fetch("/api/settings");
    if (!res.ok) return;
    const data = await res.json();
    setSettings(data.settings ?? []);
    setUsers(data.users ?? []);
  }

  useEffect(() => {
    startTransition(() => {
      void loadData();
    });
  }, []);

  async function handleSaveSetting(key: string, value: string) {
    setError("");
    setMessage("");
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (!res.ok) {
      setError("Failed to update setting");
      return;
    }
    setMessage(`Updated setting: ${key}`);
    loadData();
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, displayName, password, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to create account");
      return;
    }
    setUsername("");
    setDisplayName("");
    setPassword("");
    setMessage(`Created ${role} account.`);
    loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
          OWNER CONFIGURATION
        </p>
        <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase flex items-center gap-2">
          <Settings className="h-6 w-6 text-[#E32935]" />
          Pengaturan Brangkas
        </TextReveal>
      </div>

      {error && (
        <div className="rounded border border-[#FF6B73]/50 bg-[#FF6B73]/10 px-4 py-3 text-xs text-[#FF6B73]">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded border border-[#22C55E]/50 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#22C55E]">
          {message}
        </div>
      )}

      <MemberGateSettings />

      <PortfolioAudioSettings />

      <PortfolioContentSettings />

      {/* Configurable Rules */}
      <section className="rounded-lg bg-[#141414] red-accent-border p-5 space-y-4">
        <h2 className="font-display text-xl tracking-wider uppercase">
          Policy &amp; System Parameters
        </h2>
        <div className="space-y-3">
          {settings.map((s) => (
            <div
              key={s.id}
              className="rounded bg-[#191919] p-4 metal-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="font-mono text-xs font-bold text-[#F2EFE9]">
                  {s.key}
                </p>
                {s.description && (
                  <p className="text-xs text-[#9E9A97] mt-0.5">{s.description}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={s.value}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSettings((prev) =>
                      prev.map((item) =>
                        item.id === s.id ? { ...item, value: val } : item
                      )
                    );
                  }}
                  className="w-full sm:w-56 rounded bg-[#141414] border border-[#524E4C] px-3 py-2 min-h-[40px] font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSaveSetting(s.key, s.value)}
                  className="rounded bg-[#A71924] px-3.5 py-2 min-h-[40px] font-mono text-xs hover:bg-[#E32935] shrink-0"
                >
                  Save
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bendahara / Admin Account Management */}
      <section className="rounded-lg bg-[#141414] metal-border p-5 space-y-4">
        <h2 className="font-display text-xl tracking-wider uppercase flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-[#E32935]" />
          Bendahara &amp; Owner Accounts
        </h2>

        <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          />
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Display Name"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 8 chars)"
            className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
          />
          <div className="flex gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "BENDAHARA" | "OWNER")}
              className="rounded bg-[#191919] border border-[#524E4C] px-3 py-2.5 min-h-[44px] text-sm"
            >
              <option value="BENDAHARA">BENDAHARA</option>
              <option value="OWNER">OWNER</option>
            </select>
            <button
              type="submit"
              className="flex-1 rounded bg-[#A71924] px-3 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935]"
            >
              Add
            </button>
          </div>
        </form>

        <div className="space-y-2 pt-2">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between rounded bg-[#191919] px-4 py-3 metal-border text-xs font-mono"
            >
              <span>
                <strong className="text-[#F2EFE9]">{u.displayName}</strong> (@
                {u.username})
              </span>
              <span className="text-[#E32935]">{u.role.name}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
