"use client";

import { rankDisplayLabel } from "@/lib/rank-labels";

import React, { startTransition, useEffect, useState } from "react";
import { UserPlus, Edit3, Power, ShieldAlert } from "lucide-react";
import { Magnetic, TextReveal } from "@/components/SceneMotion";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm, useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";
import type { ContributionStatus, MemberStatus } from "@/generated/prisma/client";

interface MemberItem {
  id: string;
  rpNickname: string;
  profileImage: string | null;
  joinDate: string;
  status: MemberStatus;
  totalXp: number;
  weeklyStreak: number;
  privateNotes: string | null;
  currentRank: { name: string } | null;
  currentContribution: { status: ContributionStatus } | null;
}

export default function DashboardMembersPage() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [userRole, setUserRole] = useState<"OWNER" | "BENDAHARA" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  // Add form state
  const [nickname, setNickname] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [privateNotes, setPrivateNotes] = useState("");

  // Edit modal state
  const [editing, setEditing] = useState<MemberItem | null>(null);
  const [editNickname, setEditNickname] = useState("");
  const [editNotes, setEditNotes] = useState("");

  async function loadData() {
    setLoading(true);
    try {
      const [meRes, memRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/members"),
      ]);
      const meData = await meRes.json();
      const memData = await memRes.json();
      setUserRole(meData.user?.role ?? null);
      setMembers(memData.members ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    startTransition(() => {
      void loadData();
    });
  }, []);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rpNickname: nickname,
        profileImage: profileImage || undefined,
        privateNotes: privateNotes || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menambahkan member.");
      toast.error(data.error || "Gagal menambahkan member.");
      return;
    }
    toast.success(`Member ${nickname} ditambahkan.`);
    setNickname("");
    setProfileImage("");
    setPrivateNotes("");
    setShowAdd(false);
    loadData();
    router.refresh();
  }

  async function handleToggleStatus(m: MemberItem) {
    const nextStatus = m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (nextStatus === "INACTIVE") {
      const ok = await confirm({
        title: `Nonaktifkan ${m.rpNickname}?`,
        description:
          "Member tidak lagi wajib setor mingguan dan hilang dari daftar aktif. Data XP dan riwayat tetap tersimpan, dan member bisa diaktifkan lagi kapan saja.",
        confirmLabel: "Ya, nonaktifkan",
        destructive: true,
      });
      if (!ok) return;
    }
    const res = await fetch(`/api/members/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        reason: `Status changed to ${nextStatus}`,
      }),
    });
    if (res.ok) {
      toast.success(
        nextStatus === "INACTIVE"
          ? `${m.rpNickname} dinonaktifkan.`
          : `${m.rpNickname} diaktifkan kembali.`
      );
      loadData();
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Gagal mengubah status member.");
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`/api/members/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rpNickname: editNickname,
        privateNotes: editNotes,
        reason: "Updated by Owner",
      }),
    });
    if (res.ok) {
      toast.success(`Data ${editNickname} tersimpan.`);
      setEditing(null);
      loadData();
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Gagal menyimpan perubahan member.");
    }
  }

  const isOwner = userRole === "OWNER";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
            FAMILY ROSTER
          </p>
          <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase">
            Daftar Member
          </TextReveal>
        </div>
        {isOwner && (
          <Magnetic>
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center justify-center gap-2 rounded bg-[#A71924] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-[0.14em] uppercase hover:bg-[#E32935] shadow-[0_10px_28px_rgba(167,25,36,0.4)]"
            >
              <UserPlus className="h-4 w-4" />
              Add Member
            </button>
          </Magnetic>
        )}
      </div>

      {!isOwner && userRole && (
        <div className="flex items-center gap-2.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#F59E0B]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            Bendahara/Admin view is read-only for member identity. Only Owner
            can add, edit, or deactivate members.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded border border-[#FF6B73]/50 bg-[#FF6B73]/10 px-4 py-3 text-xs text-[#FF6B73]">
          {error}
        </div>
      )}

      {showAdd && isOwner && (
        <form
          onSubmit={handleAddMember}
          className="rounded-lg bg-[#141414] red-accent-border p-5 space-y-4"
        >
          <h2 className="font-display text-lg tracking-wider uppercase">
            New Family Member
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-xs text-[#9E9A97] mb-1">
                RP Nickname *
              </label>
              <input
                type="text"
                required
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] text-sm"
                placeholder="e.g. Tyrese_Washington"
              />
            </div>
            <div>
              <label className="block font-mono text-xs text-[#9E9A97] mb-1">
                Profile Image URL (optional)
              </label>
              <input
                type="url"
                value={profileImage}
                onChange={(e) => setProfileImage(e.target.value)}
                className="w-full rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] text-sm"
                placeholder="https://..."
              />
            </div>
          </div>
          <div>
            <label className="block font-mono text-xs text-[#9E9A97] mb-1">
              Private Notes (Owner/Admin only)
            </label>
            <textarea
              value={privateNotes}
              onChange={(e) => setPrivateNotes(e.target.value)}
              rows={2}
              className="w-full rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded border border-[#524E4C] px-4 py-2.5 min-h-[44px] text-xs font-mono"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase hover:bg-[#E32935]"
            >
              Create Member
            </button>
          </div>
        </form>
      )}

      {/* Edit Modal */}
      {editing && isOwner && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-lg bg-[#141414] red-accent-border p-6 space-y-4"
          >
            <h2 className="font-display text-xl tracking-wider uppercase">
              Edit Member
            </h2>
            <div>
              <label className="block font-mono text-xs text-[#9E9A97] mb-1">
                RP Nickname
              </label>
              <input
                type="text"
                required
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                className="w-full rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 min-h-[44px] text-sm"
              />
            </div>
            <div>
              <label className="block font-mono text-xs text-[#9E9A97] mb-1">
                Private Notes
              </label>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full rounded bg-[#191919] border border-[#524E4C] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded border border-[#524E4C] px-4 py-2.5 min-h-[44px] text-xs font-mono"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-[#A71924] px-5 py-2.5 min-h-[44px] font-display text-xs tracking-widest uppercase"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-lg bg-[#191919] animate-pulse metal-border" />
      ) : members.length === 0 ? (
        <EmptyState
          title="Belum Ada Member"
          description={
            isOwner
              ? "Belum ada anggota keluarga terdaftar. Klik tombol Add Member di atas untuk menambahkan anggota pertama."
              : "Belum ada anggota keluarga terdaftar."
          }
        />
      ) : (
        <div className="space-y-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="rounded-lg bg-[#191919] metal-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-lg tracking-wide">
                    {m.rpNickname}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                      m.status === "ACTIVE"
                        ? "border-[#22C55E]/40 text-[#22C55E]"
                        : "border-[#9E9A97]/40 text-[#9E9A97]"
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <p className="font-mono text-xs text-[#9E9A97] mt-0.5">
                  {rankDisplayLabel(m.currentRank?.name)} • {m.totalXp} XP • Streak{" "}
                  {m.weeklyStreak}w
                </p>
                {m.privateNotes && (
                  <p className="text-xs text-[#F59E0B] mt-1">
                    Note: {m.privateNotes}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {m.currentContribution && (
                  <StatusBadge status={m.currentContribution.status} />
                )}
                {isOwner && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(m);
                        setEditNickname(m.rpNickname);
                        setEditNotes(m.privateNotes ?? "");
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[#524E4C] bg-[#222222] px-3 py-2 min-h-[40px] font-mono text-xs hover:border-[#A71924]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(m)}
                      className="inline-flex items-center gap-1 rounded border border-[#524E4C] bg-[#222222] px-3 py-2 min-h-[40px] font-mono text-xs hover:border-[#E32935]"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {m.status === "ACTIVE" ? "Deactivate" : "Activate"}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
