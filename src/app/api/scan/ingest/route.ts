import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-helpers";
import { createRateLimiter } from "@/lib/rate-limit";
import {
  hashScanApiKey,
  scanApiKeyMatches,
  vaultScanPayloadSchema,
} from "@/lib/vault-scan";
import { ingestVaultScan } from "@/lib/vault-scan-service";

const checkRate = createRateLimiter({ max: 30, windowMs: 60 * 60 * 1000 });

/**
 * MoonLoader ingest. Bearer API key (hashed at rest, revocable) created in
 * /dashboard/scan. Default: scan lands PENDING for OWNER/BENDAHARA review.
 * A key explicitly enabled for auto-apply (dashboard toggle, default off)
 * auto-applies only when the global kill switch is on AND every guardrail
 * passes; otherwise PENDING with blocked reasons. Dedupe unchanged.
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
        autoApply: true,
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
        { error: "Terlalu banyak scan, coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds ?? 60) } }
      );
    }

    const payload = vaultScanPayloadSchema.parse(await req.json());
    const { scan, duplicate, autoApplied, blockedReasons } = await ingestVaultScan(payload, {
      id: key.id,
      label: key.label,
      autoApply: key.autoApply,
      createdById: key.createdById,
      createdByName: key.createdBy.displayName,
    });
    await prisma.scanApiKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() },
    });

    return NextResponse.json(
      {
        ok: true,
        scanId: scan.id,
        status: scan.status,
        duplicate,
        autoApplied,
        blockedReasons,
        message: duplicate
          ? "Scan sama sudah diterima sebelumnya (duplikat ditolak)."
          : autoApplied
            ? "Scan otomatis diterapkan ke website (semua pengaman lulus)."
            : blockedReasons.length > 0
              ? `Scan masuk review manual. Auto-apply tertahan: ${blockedReasons.join(" ")}`
              : "Scan diterima, menunggu review bendahara di dashboard.",
      },
      { status: duplicate ? 200 : 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
