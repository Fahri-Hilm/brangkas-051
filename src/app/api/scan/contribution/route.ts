import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-helpers";
import { createRateLimiter } from "@/lib/rate-limit";
import { hashScanApiKey, scanApiKeyMatches } from "@/lib/vault-scan";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { validateContributionAmount } from "@/lib/rules";
import { quotaFor, refundAppliedCredit } from "@/lib/contribution-credit";
import { recordAuditLog } from "@/lib/audit";
import {
  matchMemberName,
  moonloaderContributionSchema,
  moonloaderMarker,
  notesContainMarker,
} from "@/lib/moonloader-contribution";

const checkRate = createRateLimiter({ max: 120, windowMs: 60 * 60 * 1000 });

/**
 * MoonLoader v2 contribution ingest. Same Bearer scan API key as scan
 * ingest. A deposit report (/051 setor ... or a Logs Brankas SIMPAN row)
 * lands as a REVIEW contribution; treasurer approve records it through
 * the existing verify flow (credit excess + cash handled there).
 * Dedupe by clientId marker in notes.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = req.headers.get("authorization") ?? "";
    const plain = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!plain) {
      return NextResponse.json({ error: "API key diperlukan." }, { status: 401 });
    }
    const key = await prisma.scanApiKey.findUnique({
      where: { keyHash: hashScanApiKey(plain) },
      select: {
        id: true,
        keyHash: true,
        revokedAt: true,
        label: true,
        createdById: true,
        createdBy: { select: { displayName: true } },
      },
    });
    if (!key || key.revokedAt || !scanApiKeyMatches(plain, key.keyHash)) {
      return NextResponse.json({ error: "API key tidak valid." }, { status: 401 });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const rate = checkRate(`${key.id}:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak laporan setoran, coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds ?? 60) } }
      );
    }

    const parsed = moonloaderContributionSchema.parse(await req.json());
    const activeMembers = await prisma.member.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, rpNickname: true },
    });
    const match = matchMemberName(parsed.memberName, activeMembers);
    if (match.kind === "none") {
      return NextResponse.json(
        { error: `Member "${parsed.memberName}" tidak ketemu. Cek ejaan atau pakai nama lengkap.` },
        { status: 404 }
      );
    }
    if (match.kind === "ambiguous") {
      const names = match.candidates.map((c) => c.rpNickname);
      return NextResponse.json(
        {
          error: `Nama "${parsed.memberName}" ambigu: ${names.join(", ")}. Ulangi pakai nama lengkap.`,
          candidates: names,
        },
        { status: 409 }
      );
    }
    const member = match.member;

    const period = await ensureCurrentPeriod();
    const marker = moonloaderMarker(parsed.clientId);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.contribution.findUnique({
        where: {
          memberId_periodId: { memberId: member.id, periodId: period.id },
        },
      });

      if (existing && notesContainMarker(existing.notes, parsed.clientId)) {
        return { duplicate: true as const, contribution: existing };
      }
      if (existing && (existing.status === "COMPLETE" || existing.status === "LATE")) {
        return { alreadyVerified: true as const, contribution: existing };
      }

      // Same top-up semantics as treasurer recording: same-method
      // PENDING/REVIEW row accumulates, credit-applied portion carries.
      let creditApplied = 0;
      let baseQuantity = 0;
      if (existing && existing.method === parsed.method) {
        creditApplied = existing.creditApplied;
        baseQuantity =
          existing.status === "PENDING" ? existing.quantity : existing.creditApplied;
        // A REVIEW row from an earlier MoonLoader report keeps its
        // reported quantity so repeated deposits accumulate.
        if (existing.status === "REVIEW" && existing.notes?.includes("[ML:")) {
          baseQuantity = existing.quantity;
        }
      } else if (existing && existing.creditApplied > 0 && existing.method) {
        await refundAppliedCredit(tx, {
          contributionId: existing.id,
          memberId: member.id,
          method: existing.method,
          creditApplied: existing.creditApplied,
          actorId: key.createdById,
          actorName: key.createdBy.displayName,
          reason: "Laporan MoonLoader metode lain, kredit yang terpakai dikembalikan",
        });
      }

      const totalQuantity = baseQuantity + parsed.quantity;
      const validation = validateContributionAmount(parsed.method, totalQuantity);
      const sourceLabel =
        parsed.source === "logs" ? "Logs Brankas SIMPAN" : "command /051 setor";
      const notes = [
        marker,
        `[MoonLoader ${sourceLabel}] ${member.rpNickname} setor ${parsed.quantity} ${parsed.method}` +
          (baseQuantity > 0
            ? ` (top-up: sudah ${baseQuantity} + ${parsed.quantity} = ${totalQuantity}, kuota ${quotaFor(parsed.method)})`
            : ` (kuota ${quotaFor(parsed.method)})`) +
          (parsed.detail ? ` — ${parsed.detail}` : ""),
        validation.valid ? null : `[BELUM LUNAS: ${validation.reason}]`,
        existing?.notes && !existing.notes.includes(marker) ? existing.notes : null,
      ]
        .filter(Boolean)
        .join(" ");

      const data = {
        method: parsed.method,
        quantity: totalQuantity,
        creditApplied,
        previouslyCreditedQuantity:
          existing && existing.method === parsed.method
            ? existing.previouslyCreditedQuantity
            : 0,
        status: "REVIEW" as const,
        submittedAt: new Date(),
        recordedById: key.createdById,
        notes,
      };

      let upserted;
      if (existing) {
        const claimed = await tx.contribution.updateMany({
          where: { id: existing.id, status: { in: ["PENDING", "REVIEW"] } },
          data,
        });
        if (claimed.count === 0) {
          return { alreadyVerified: true as const, contribution: existing };
        }
        upserted = await tx.contribution.findUniqueOrThrow({
          where: { id: existing.id },
        });
      } else {
        upserted = await tx.contribution.create({
          data: { memberId: member.id, periodId: period.id, ...data },
        });
      }

      await recordAuditLog(
        {
          actorId: key.createdById,
          actorName: key.createdBy.displayName,
          action: "CONTRIBUTION_RECORDED",
          entityType: "Contribution",
          entityId: upserted.id,
          newValue: {
            memberId: member.id,
            method: parsed.method,
            quantity: totalQuantity,
            depositedQuantity: parsed.quantity,
            source: `moonloader-${parsed.source}`,
            clientId: parsed.clientId,
            status: "REVIEW",
          },
        },
        tx
      );
      return { duplicate: false as const, contribution: upserted, validation };
    });

    await prisma.scanApiKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() },
    });

    if ("alreadyVerified" in result && result.alreadyVerified) {
      return NextResponse.json(
        {
          ok: false,
          message: `${member.rpNickname} sudah lunas minggu ini. Kelebihan setor dicatat bendahara manual.`,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      {
        ok: true,
        duplicate: result.duplicate,
        contributionId: result.contribution.id,
        status: result.contribution.status,
        message: result.duplicate
          ? "Laporan setoran sama sudah diterima (duplikat ditolak)."
          : `Setoran ${member.rpNickname} masuk antrean bendahara. Approve di dashboard > Setoran.`,
      },
      { status: result.duplicate ? 200 : 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
