import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { guestbookModerationSchema } from "@/lib/guestbook";

/** Owner-only guestbook moderation. */
export async function GET() {
  try {
    await requireAuth(["OWNER"]);
    const entries = await prisma.portfolioGuestbook.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
      select: { id: true, name: true, message: true, status: true, reviewedAt: true, createdAt: true, reviewedBy: { select: { displayName: true } } },
    });
    return NextResponse.json({ entries }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return handleApiError(error); }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const { id, status } = guestbookModerationSchema.parse(await req.json());
    const existing = await prisma.portfolioGuestbook.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existing) return NextResponse.json({ error: "Shoutout tidak ditemukan." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.portfolioGuestbook.update({
        where: { id },
        data: { status, reviewedById: status === "PENDING" ? null : session.userId, reviewedAt: status === "PENDING" ? null : new Date() },
        select: { id: true, name: true, message: true, status: true, reviewedAt: true, createdAt: true, reviewedBy: { select: { displayName: true } } },
      });
      await recordAuditLog({ actorId: session.userId, actorName: session.displayName, action: "GUESTBOOK_MODERATED", entityType: "PortfolioGuestbook", entityId: row.id, previousValue: { status: existing.status }, newValue: { status: row.status } }, tx);
      return row;
    });
    return NextResponse.json({ entry: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return handleApiError(error); }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const id = req.nextUrl.searchParams.get("id") ?? "";
    const existing = await prisma.portfolioGuestbook.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existing) return NextResponse.json({ error: "Shoutout tidak ditemukan." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    await prisma.$transaction(async (tx) => {
      await tx.portfolioGuestbook.delete({ where: { id } });
      await recordAuditLog({ actorId: session.userId, actorName: session.displayName, action: "GUESTBOOK_DELETED", entityType: "PortfolioGuestbook", entityId: id, previousValue: { status: existing.status } }, tx);
    });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return handleApiError(error); }
}
