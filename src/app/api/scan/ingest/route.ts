import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-helpers";
import { createRateLimiter } from "@/lib/rate-limit";
import {
  hashScanApiKey,
  scanApiKeyMatches,
  vaultScanPayloadSchema,
} from "@/lib/vault-scan";
import { createVaultScan } from "@/lib/vault-scan-service";

const checkRate = createRateLimiter({ max: 30, windowMs: 60 * 60 * 1000 });

/**
 * MoonLoader ingest. Bearer API key (hashed at rest, revocable) created in
 * /dashboard/scan. Scans always land PENDING — stock only changes after
 * OWNER/BENDAHARA review, so a leaked key cannot overwrite the treasury.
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
      select: { id: true, keyHash: true, revokedAt: true },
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
    const { scan, duplicate } = await createVaultScan(payload, key.id);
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
        message: duplicate
          ? "Scan sama sudah diterima sebelumnya."
          : "Scan diterima, menunggu review bendahara di dashboard.",
      },
      { status: duplicate ? 200 : 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
