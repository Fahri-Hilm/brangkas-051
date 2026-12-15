import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import { recordAuditLog } from "./audit";
import {
  aggregateScanEntries,
  evaluateAutoApply,
  hashScanPayload,
  normalizeItemName,
  summarizeScan,
  vaultLogDedupeHash,
  type VaultScanPayload,
} from "./vault-scan";

/**
 * Create a PENDING scan with layered double-entry protection:
 * 1. clientScanId unique (stable per Lua scan session, retry-safe),
 * 2. content hash dedupe against any PENDING/APPLIED scan (no time window,
 *    any scanner) — identical contents never enter twice,
 * 3. advisory lock serializes concurrent identical sends/imports.
 * A REJECTED scan does not block re-sending the same contents.
 */
export async function createVaultScan(
  payload: VaultScanPayload,
  apiKeyId: string | null
) {
  const payloadHash = hashScanPayload(payload);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payloadHash}))`;
    if (payload.clientScanId) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payload.clientScanId}))`;
      const existing = await tx.vaultScan.findUnique({
        where: { clientScanId: payload.clientScanId },
        select: { id: true, status: true, autoApplied: true, autoApplyBlockedReasons: true },
      });
      if (existing) return { scan: existing, duplicate: true };
    }
    const identical = await tx.vaultScan.findFirst({
      where: { payloadHash, status: { in: ["PENDING", "APPLIED"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, autoApplied: true, autoApplyBlockedReasons: true },
    });
    if (identical) return { scan: identical, duplicate: true };

    const scan = await tx.vaultScan.create({
      data: {
        clientScanId: payload.clientScanId ?? null,
        payloadHash,
        source: payload.source,
        scannerName: payload.scannerName,
        payload: payload as unknown as Prisma.InputJsonValue,
        summary: summarizeScan(payload) as unknown as Prisma.InputJsonValue,
        apiKeyId,
      },
      select: { id: true, status: true, autoApplied: true, autoApplyBlockedReasons: true },
    });
    return { scan, duplicate: false };
  });
}

export interface ApplyScanResult {
  alreadyApplied?: boolean;
  itemsUpdated: number;
  itemsCreated: number;
  cashAdjustment: number | null;
  logsImported: number;
}

/**
 * Apply a PENDING scan in one transaction: snapshot quantities for scanned
 * items only (unscanned items untouched), movement rows for every diff,
 * clean-cash balance adjustment, deduped vault logs, audit log.
 */
export interface ApplyScanOptions {
  /** scanned name -> website item name, edited by treasurer before apply */
  nameMappings?: Record<string, string>;
  /** Explicitly zero DB items absent from this scan (default: untouched) */
  zeroMissing?: boolean;
  /** Set when guardrails auto-apply on ingest; audit distinguishes it. */
  auto?: { keyLabel: string };
}

export async function applyVaultScan(
  scanId: string,
  actor: { userId: string; displayName: string },
  options: ApplyScanOptions = {}
): Promise<ApplyScanResult> {
  return prisma.$transaction((tx) => applyVaultScanTx(tx, scanId, actor, options));
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function applyVaultScanTx(
  tx: Tx,
  scanId: string,
  actor: { userId: string; displayName: string },
  options: ApplyScanOptions = {}
): Promise<ApplyScanResult> {
  {
    // Atomic claim: only one apply can win.
    const claimed = await tx.vaultScan.updateMany({
      where: { id: scanId, status: "PENDING" },
      data: {
        status: "APPLIED",
        appliedById: actor.userId,
        appliedAt: new Date(),
        autoApplied: Boolean(options.auto),
      },
    });
    if (claimed.count === 0) {
      // Idempotent apply: double-click / concurrent apply of an already
      // applied scan is a no-op success, never a second stock/cash change.
      const existing = await tx.vaultScan.findUnique({
        where: { id: scanId },
        select: { status: true },
      });
      if (existing?.status === "APPLIED") {
        return {
          alreadyApplied: true,
          itemsUpdated: 0,
          itemsCreated: 0,
          cashAdjustment: 0,
          logsImported: 0,
        };
      }
      throw new Error("Scan tidak ditemukan atau sudah diproses.");
    }
    const scan = await tx.vaultScan.findUniqueOrThrow({ where: { id: scanId } });
    const payload = scan.payload as unknown as VaultScanPayload;
    const mappings = new Map(
      Object.entries(options.nameMappings ?? {}).map(([from, to]) => [
        normalizeItemName(from),
        to.trim(),
      ])
    );
    const entries = aggregateScanEntries(payload).map((entry) => {
      const mapped = mappings.get(normalizeItemName(entry.name));
      return mapped ? { ...entry, name: mapped } : entry;
    });

    const existingItems = await tx.inventoryItem.findMany({
      select: { id: true, name: true, currentQuantity: true },
    });
    const byNormalized = new Map(
      existingItems.map((item) => [normalizeItemName(item.name), item])
    );

    let itemsUpdated = 0;
    let itemsCreated = 0;
    for (const entry of entries) {
      const existing = byNormalized.get(normalizeItemName(entry.name));
      if (!existing) {
        const created = await tx.inventoryItem.create({
          data: {
            name: entry.name,
            category: entry.category,
            unit: entry.unit,
            currentQuantity: entry.quantity,
            publicVisible: entry.publicVisible,
            notes: `Dari scan MoonLoader (${scan.scannerName})`,
          },
          select: { id: true },
        });
        itemsCreated += 1;
        if (entry.quantity !== 0) {
          await tx.inventoryTransaction.create({
            data: {
              itemId: created.id,
              quantity: entry.quantity,
              txType: "ADJUSTMENT",
              description: `Scan brangkas ${scan.scannerName}: stok awal ${entry.name}`,
              relatedRef: `vault-scan:${scan.id}`,
              idempotencyKey: `vault-scan:${scan.id}:${normalizeItemName(entry.name)}`,
              publicVisible: entry.publicVisible,
              userId: actor.userId,
            },
          });
        }
        continue;
      }
      const diff = entry.quantity - existing.currentQuantity;
      if (diff === 0) continue;
      await tx.inventoryItem.update({
        where: { id: existing.id },
        data: { currentQuantity: entry.quantity },
      });
      await tx.inventoryTransaction.create({
        data: {
          itemId: existing.id,
          quantity: diff,
          txType: "ADJUSTMENT",
          description: `Scan brangkas ${scan.scannerName}: ${entry.name} ${existing.currentQuantity} → ${entry.quantity}`,
          relatedRef: `vault-scan:${scan.id}`,
          idempotencyKey: `vault-scan:${scan.id}:${normalizeItemName(entry.name)}`,
          publicVisible: entry.publicVisible,
          userId: actor.userId,
        },
      });
      itemsUpdated += 1;
    }

    if (options.zeroMissing) {
      const scannedKeys = new Set(entries.map((e) => normalizeItemName(e.name)));
      for (const item of existingItems) {
        if (scannedKeys.has(normalizeItemName(item.name)) || item.currentQuantity === 0) {
          continue;
        }
        await tx.inventoryItem.update({
          where: { id: item.id },
          data: { currentQuantity: 0 },
        });
        await tx.inventoryTransaction.create({
          data: {
            itemId: item.id,
            quantity: -item.currentQuantity,
            txType: "ADJUSTMENT",
            description: `Scan brangkas ${scan.scannerName}: ${item.name} tidak ada di scan, dinolkan atas konfirmasi bendahara`,
            relatedRef: `vault-scan:${scan.id}`,
            idempotencyKey: `vault-scan:${scan.id}:missing:${normalizeItemName(item.name)}`,
            publicVisible: false,
            userId: actor.userId,
          },
        });
        itemsUpdated += 1;
      }
    }

    let cashAdjustment: number | null = null;
    if (payload.money?.clean != null) {
      const verified = await tx.financialTransaction.findMany({
        where: { verificationStatus: "VERIFIED" },
        select: { txType: true, amount: true },
      });
      const balance = verified.reduce((acc, t) => {
        if (t.txType === "OUTGOING") return acc - t.amount;
        return acc + t.amount;
      }, 0);
      const diff = payload.money.clean - balance;
      cashAdjustment = diff;
      if (diff !== 0) {
        await tx.financialTransaction.create({
          data: {
            txType: "ADJUSTMENT",
            amount: diff,
            category: "Scan Brangkas",
            description: `Penyesuaian kas dari scan MoonLoader (${scan.scannerName}): $${balance.toLocaleString("en-US")} → $${payload.money.clean.toLocaleString("en-US")}`,
            verificationStatus: "VERIFIED",
            publicVisible: false,
            idempotencyKey: `vault-scan:${scan.id}:cash`,
            userId: actor.userId,
          },
        });
      }
    }

    let logsImported = 0;
    if (payload.logs.length > 0) {
      const result = await tx.vaultLogEntry.createMany({
        data: payload.logs.map((log) => ({
          dedupeHash: vaultLogDedupeHash(log),
          occurredAt: log.time,
          memberName: log.member,
          action: log.action,
          category: log.category ?? null,
          detail: log.detail,
          scanId: scan.id,
        })),
        skipDuplicates: true,
      });
      logsImported = result.count;
    }

    await recordAuditLog(
      {
        actorId: actor.userId,
        actorName: actor.displayName,
        action: options.auto ? "VAULT_SCAN_AUTO_APPLIED" : "VAULT_SCAN_APPLIED",
        entityType: "VaultScan",
        entityId: scan.id,
        newValue: {
          scannerName: scan.scannerName,
          autoApplied: Boolean(options.auto),
          apiKeyLabel: options.auto?.keyLabel ?? null,
          itemsUpdated,
          itemsCreated,
          cashAdjustment,
          logsImported,
        },
        reason: options.auto
          ? `Auto-apply berpagar via kunci "${options.auto.keyLabel}" (semua guardrail lulus)`
          : "Scan MoonLoader diterapkan setelah review bendahara",
      },
      tx
    );

    return { itemsUpdated, itemsCreated, cashAdjustment, logsImported };
  }
}

export const SCAN_AUTO_APPLY_SETTING = "scan_auto_apply_enabled";

/** Global kill switch: enabled unless explicitly set to "0" in dashboard. */
export async function isScanAutoApplyGloballyEnabled(): Promise<boolean> {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: SCAN_AUTO_APPLY_SETTING },
    select: { value: true },
  });
  return setting?.value !== "0";
}

export interface IngestKey {
  id: string;
  label: string;
  autoApply: boolean;
  createdById: string;
  createdByName: string;
}

/**
 * Ingest from MoonLoader in ONE transaction: dedupe -> create -> guarded
 * auto-apply (only if this key opted in AND global switch on AND every
 * guardrail passes). Blocked scans stay PENDING with stored reasons.
 * Manual dashboard import never auto-applies (no key).
 */
export async function ingestVaultScan(payload: VaultScanPayload, key: IngestKey) {
  const payloadHash = hashScanPayload(payload);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payloadHash}))`;
    if (payload.clientScanId) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payload.clientScanId}))`;
      const existing = await tx.vaultScan.findUnique({
        where: { clientScanId: payload.clientScanId },
        select: { id: true, status: true, autoApplied: true, autoApplyBlockedReasons: true },
      });
      if (existing) {
        return {
          scan: existing,
          duplicate: true,
          autoApplied: existing.autoApplied,
          blockedReasons: (existing.autoApplyBlockedReasons as string[] | null) ?? [],
        };
      }
    }
    const identical = await tx.vaultScan.findFirst({
      where: { payloadHash, status: { in: ["PENDING", "APPLIED"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, autoApplied: true, autoApplyBlockedReasons: true },
    });
    if (identical) {
      return {
        scan: identical,
        duplicate: true,
        autoApplied: identical.autoApplied,
        blockedReasons: (identical.autoApplyBlockedReasons as string[] | null) ?? [],
      };
    }

    const scan = await tx.vaultScan.create({
      data: {
        clientScanId: payload.clientScanId ?? null,
        payloadHash,
        source: payload.source,
        scannerName: payload.scannerName,
        payload: payload as unknown as Prisma.InputJsonValue,
        summary: summarizeScan(payload) as unknown as Prisma.InputJsonValue,
        apiKeyId: key.id,
      },
      select: { id: true, status: true, autoApplied: true, autoApplyBlockedReasons: true },
    });

    if (!key.autoApply) {
      return { scan, duplicate: false, autoApplied: false, blockedReasons: [] as string[] };
    }

    const setting = await tx.systemSetting.findUnique({
      where: { key: SCAN_AUTO_APPLY_SETTING },
      select: { value: true },
    });
    let reasons: string[] = [];
    if (setting?.value === "0") {
      reasons = ["Auto-apply global sedang dimatikan di dashboard (kill switch)."];
    } else {
      const [items, verified] = await Promise.all([
        tx.inventoryItem.findMany({ select: { name: true, currentQuantity: true } }),
        tx.financialTransaction.findMany({
          where: { verificationStatus: "VERIFIED" },
          select: { txType: true, amount: true },
        }),
      ]);
      const stock = new Map(
        items.map((i) => [
          normalizeItemName(i.name),
          { name: i.name, quantity: i.currentQuantity },
        ])
      );
      const cashBalance = verified.reduce(
        (acc, t) => (t.txType === "OUTGOING" ? acc - t.amount : acc + t.amount),
        0
      );
      reasons = evaluateAutoApply(payload, stock, cashBalance).reasons;
    }

    if (reasons.length > 0) {
      await tx.vaultScan.update({
        where: { id: scan.id },
        data: { autoApplyBlockedReasons: reasons as unknown as Prisma.InputJsonValue },
      });
      return { scan, duplicate: false, autoApplied: false, blockedReasons: reasons };
    }

    const result = await applyVaultScanTx(
      tx,
      scan.id,
      { userId: key.createdById, displayName: key.createdByName },
      { auto: { keyLabel: key.label } }
    );
    return {
      scan: { ...scan, status: "APPLIED" as const, autoApplied: true },
      duplicate: false,
      autoApplied: true,
      blockedReasons: [] as string[],
      result,
    };
  });
}
