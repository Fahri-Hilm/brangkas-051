import React from "react";
import { redirect } from "next/navigation";
import { ScrollText } from "lucide-react";
import { TextReveal } from "@/components/SceneMotion";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DashboardAuditLogsPage() {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    redirect("/dashboard");
  }

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
          IMMUTABLE SECURITY TRAIL
        </p>
        <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase flex items-center gap-2">
          <ScrollText className="h-6 w-6 text-[#E32935]" />
          Audit Log
        </TextReveal>
      </div>

      <div className="space-y-2.5">
        {logs.length === 0 ? (
          <div className="rounded-lg bg-[#141414] metal-border p-8 text-center text-sm text-[#9E9A97]">
            No audit events recorded yet.
          </div>
        ) : (
          logs.map((l) => (
            <div
              key={l.id}
              className="rounded-lg bg-[#191919] metal-border p-4 text-xs font-mono space-y-1"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span>
                  <strong className="text-[#E32935]">{l.action}</strong> •{" "}
                  <span className="text-[#F2EFE9]">{l.entityType}</span>{" "}
                  <span className="text-[#9E9A97]">({l.entityId})</span>
                </span>
                <span className="text-[#9E9A97]">
                  {l.actorName} • {new Date(l.createdAt).toLocaleString("id-ID")}
                </span>
              </div>
              {l.reason && (
                <p className="text-[#F59E0B]">Reason: {l.reason}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
