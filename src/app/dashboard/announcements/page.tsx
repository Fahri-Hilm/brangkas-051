"use client";

import React, { startTransition, useEffect, useState } from "react";
import { Megaphone, PlusCircle } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm, useToast } from "@/components/Toast";

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  category: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  createdAt: string;
}

export default function DashboardAnnouncementsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState<AnnouncementRow[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [status, setStatus] = useState<"PUBLISHED" | "DRAFT">("PUBLISHED");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    const res = await fetch("/api/announcements");
    const data = await res.json();
    setList(data.announcements ?? []);
  }

  useEffect(() => {
    startTransition(() => {
      void loadData();
    });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content, category, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal membuat pengumuman.");
      toast.error(data.error || "Gagal membuat pengumuman.");
      return;
    }
    setTitle("");
    setContent("");
    setMessage("Pengumuman dibuat.");
    toast.success("Pengumuman dibuat.");
    loadData();
  }

  async function handleStatusChange(
    row: AnnouncementRow,
    nextStatus: "PUBLISHED" | "ARCHIVED"
  ) {
    if (nextStatus === "ARCHIVED") {
      const ok = await confirm({
        title: "Arsipkan pengumuman ini?",
        description: `"${row.title}" tidak lagi tampil di halaman publik. Pengumuman masih bisa diterbitkan lagi dari sini.`,
        confirmLabel: "Ya, arsipkan",
        destructive: true,
      });
      if (!ok) return;
    }
    const res = await fetch("/api/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, status: nextStatus }),
    });
    if (res.ok) {
      toast.success(
        nextStatus === "ARCHIVED"
          ? "Pengumuman diarsipkan."
          : "Pengumuman diterbitkan."
      );
      loadData();
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Gagal mengubah status pengumuman.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
          OWNER BROADCAST
        </p>
        <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase flex items-center gap-2">
          <Megaphone className="h-6 w-6 text-[#E32935]" />
          Pengumuman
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

      <form
        onSubmit={handleCreate}
        className="rounded-lg bg-[#141414] red-accent-border p-5 space-y-4"
      >
        <h2 className="font-display text-lg tracking-wider uppercase flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#E32935]" />
          New Announcement
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="sm:col-span-2 rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] text-sm"
          >
            <option value="GENERAL">General</option>
            <option value="CONTRIBUTION">Contribution</option>
            <option value="RULES">Rules</option>
            <option value="INVENTORY">Inventory</option>
            <option value="EVENTS">Events</option>
            <option value="IMPORTANT_NOTICE">Important Notice</option>
          </select>
        </div>
        <textarea
          required
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Announcement content..."
          className="w-full rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 text-sm"
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "PUBLISHED" | "DRAFT")}
            className="rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] text-sm"
          >
            <option value="PUBLISHED">Publish Immediately</option>
            <option value="DRAFT">Save as Draft</option>
          </select>
          <button
            type="submit"
            className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935]"
          >
            Post Announcement
          </button>
        </div>
      </form>

      {list.length === 0 ? (
        <EmptyState
          title="Belum Ada Pengumuman"
          description="Belum ada pengumuman tercatat. Buat pengumuman pertama lewat formulir di atas."
        />
      ) : (
      <div className="space-y-3">
        {list.map((a) => (
          <div
            key={a.id}
            className="rounded-lg bg-[#191919] metal-border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
                <span className="text-[#E32935]">{a.category}</span>
                <span className="text-[#9E9A97]">• {a.status}</span>
              </div>
              <h3 className="font-display text-lg mt-1">{a.title}</h3>
              <p className="text-xs text-[#9E9A97] mt-1">{a.content}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              {a.status !== "PUBLISHED" && (
                <button
                  type="button"
                  onClick={() => handleStatusChange(a, "PUBLISHED")}
                  className="rounded border border-[#22C55E]/50 px-3 py-2 min-h-[40px] font-mono text-xs text-[#22C55E]"
                >
                  Publish
                </button>
              )}
              {a.status !== "ARCHIVED" && (
                <button
                  type="button"
                  onClick={() => handleStatusChange(a, "ARCHIVED")}
                  className="rounded border border-[#524E4C] px-3 py-2 min-h-[40px] font-mono text-xs text-[#9E9A97]"
                >
                  Archive
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}
