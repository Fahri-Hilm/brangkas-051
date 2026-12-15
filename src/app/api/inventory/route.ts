import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";
import {
  isPublicInventoryTx,
  toPublicInventoryItem,
} from "@/lib/public-inventory";

const inventoryTxSchema = z.object({
  itemId: z.string().uuid(),
  txType: z.enum(["IN", "OUT", "ADJUSTMENT"]),
  quantity: z.number().int().refine((n) => n !== 0, "Quantity cannot be zero"),
  description: z.string().trim().min(2).max(300),
  relatedRef: z.string().max(120).optional(),
  idempotencyKey: z.string().max(120).optional(),
  publicVisible: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireMemberAccessForApi();
    const session = await getSession();
    const isPrivileged = Boolean(session);
    const category = req.nextUrl.searchParams.get("category");

    const [items, transactions] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: {
          ...(isPrivileged ? {} : { publicVisible: true }),
          ...(category ? { category: category as never } : {}),
        },
        orderBy: { category: "asc" },
      }),
      prisma.inventoryTransaction.findMany({
        where: isPrivileged ? {} : { publicVisible: true },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          txType: true,
          quantity: true,
          description: true,
          relatedRef: true,
          publicVisible: true,
          createdAt: true,
          item: { select: { id: true, name: true, category: true, unit: true } },
          ...(isPrivileged ? { user: { select: { displayName: true } } } : {}),
        },
      }),
    ]);

    if (!isPrivileged) {
      // Sensitive stock (AMMO/KEVLAR) quantities and movements never go
      // public, even when the item is flagged publicVisible.
      return NextResponse.json({
        items: items.map(toPublicInventoryItem),
        transactions: transactions.filter(isPublicInventoryTx),
      });
    }

    return NextResponse.json({ items, transactions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER", "BENDAHARA"]);
    const body = await req.json();
    const parsed = inventoryTxSchema.parse(body);

    if (parsed.txType !== "ADJUSTMENT" && parsed.quantity < 0) {
      return NextResponse.json(
        { error: "IN and OUT quantities must be positive." },
        { status: 400 }
      );
    }

    if (parsed.idempotencyKey) {
      const dup = await prisma.inventoryTransaction.findUnique({
        where: { idempotencyKey: parsed.idempotencyKey },
      });
      if (dup) {
        return NextResponse.json({ transaction: dup, deduplicated: true });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({
        where: { id: parsed.itemId },
      });
      if (!item) {
        throw new Error("ITEM_NOT_FOUND");
      }

      const delta =
        parsed.txType === "IN"
          ? parsed.quantity
          : parsed.txType === "OUT"
          ? -parsed.quantity
          : parsed.quantity;

      const stockUpdate =
        delta >= 0
          ? await tx.inventoryItem.updateMany({
              where: { id: item.id },
              data: { currentQuantity: { increment: delta } },
            })
          : await tx.inventoryItem.updateMany({
              where: {
                id: item.id,
                currentQuantity: { gte: -delta },
              },
              data: { currentQuantity: { decrement: -delta } },
            });
      if (stockUpdate.count === 0) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      const invTx = await tx.inventoryTransaction.create({
        data: {
          itemId: item.id,
          quantity: parsed.quantity,
          txType: parsed.txType,
          description: parsed.description,
          relatedRef: parsed.relatedRef ?? null,
          idempotencyKey: parsed.idempotencyKey ?? null,
          publicVisible: parsed.publicVisible ?? true,
          userId: session.userId,
        },
      });

      const updatedItem = await tx.inventoryItem.findUniqueOrThrow({
        where: { id: item.id },
      });
      const nextQty = updatedItem.currentQuantity;

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: `INVENTORY_${parsed.txType}`,
          entityType: "InventoryItem",
          entityId: item.id,
          previousValue: { currentQuantity: nextQty - delta },
          newValue: { currentQuantity: nextQty, txId: invTx.id },
          reason: parsed.description,
        },
        tx
      );

      return { invTx, updatedItem };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "ITEM_NOT_FOUND") {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        { error: "Insufficient stock for outgoing transaction" },
        { status: 400 }
      );
    }
    return handleApiError(error);
  }
}
