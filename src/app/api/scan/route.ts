import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import {
  diffScanAgainstStock,
  normalizeItemName,
  vaultScanPayloadSchema,
  type VaultScanPayload,
} from "@/lib/vault-scan";
import { createVaultScan } from "@/lib/vault-scan-service";

const PRIVILEGED_ROLES = ["OWNER", "BENDAHARA"] as const;
const NO_STORE = { "Cache-Control": "no-store" };

/** Dashboard review list with stock diff + current cash balance. */
export async function GET() {
  try {
    await requireAuth([...PRIVILEGED_ROLES]);
    const [scans, items, verified] = await Promise.all([
      prisma.vaultScan.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          source: true,
          scannerName: true,
          status: true,
          payload: true,
          summary: true,
          appliedAt: true,
          autoApplied: true,
          autoApplyBlockedReasons: true,
          apiKey: { select: { label: true } },
          createdAt: true,
          appliedBy: { select: { displayName: true } },
          _count: { select: { logEntries: true } },
        },
      }),
      prisma.inventoryItem.findMany({ select: { name: true, currentQuantity: true } }),
      prisma.financialTransaction.findMany({
        where: { verificationStatus: "VERIFIED" },
        select: { txType: true, amount: true },
      }),
    ]);
    const stock = new Map(items.map((i) => [normalizeItemName(i.name), i.currentQuantity]));
    const cashBalance = verified.reduce(
      (acc, t) => (t.txType === "OUTGOING" ? acc - t.amount : acc + t.amount),
      0
    );

    return NextResponse.json(
      {
        cashBalance,
        scans: scans.map((scan) => {
          const diff = diffScanAgainstStock(
            scan.payload as unknown as VaultScanPayload,
            stock
          );
          const scannedKeys = new Set(diff.map((d) => normalizeItemName(d.name)));
          return {
            ...scan,
            diff,
            missingFromScan: items
              .filter(
                (i) => !scannedKeys.has(normalizeItemName(i.name)) && i.currentQuantity !== 0
              )
              .map((i) => ({ name: i.name, current: i.currentQuantity })),
          };
        }),
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

/** Fallback import of the JSON file saved by the Lua script. */
export async function POST(req: NextRequest) {
  try {
    await requireAuth([...PRIVILEGED_ROLES]);
    const payload = vaultScanPayloadSchema.parse(await req.json());
    const { scan, duplicate } = await createVaultScan(
      { ...payload, source: payload.source || "import-json" },
      null
    );
    return NextResponse.json(
      { ok: true, scanId: scan.id, status: scan.status, duplicate },
      { status: duplicate ? 200 : 201, headers: NO_STORE }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
