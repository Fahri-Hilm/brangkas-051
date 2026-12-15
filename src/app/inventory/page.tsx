import React from "react";
import { PublicNav } from "@/components/PublicNav";
import { PublicPageHero } from "@/components/PublicPageHero";
import {
  isPublicInventoryTx,
  toPublicInventoryItem,
} from "@/lib/public-inventory";
import {
  InventoryClient,
  type InventoryItemView,
  type InventoryTxView,
} from "@/components/InventoryClient";
import { prisma } from "@/lib/prisma";
import { enforceMemberGatePage } from "@/lib/member-gate-server";

export const dynamic = "force-dynamic";

export default async function PublicInventoryPage() {
  await enforceMemberGatePage("/inventory");
  let items: InventoryItemView[] = [];
  let transactions: InventoryTxView[] = [];

  try {
    const rawItems = await prisma.inventoryItem.findMany({
      where: { publicVisible: true },
      orderBy: [{ currentQuantity: "desc" }, { name: "asc" }],
    });
    // Sensitive quantities (AMMO/KEVLAR) are redacted server-side.
    items = rawItems.map(toPublicInventoryItem);

    const rawTxs = await prisma.inventoryTransaction.findMany({
      where: { publicVisible: true },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        txType: true,
        quantity: true,
        description: true,
        createdAt: true,
        item: { select: { name: true, unit: true, category: true } },
      },
    });
    transactions = rawTxs.filter(isPublicInventoryTx).map((t) => ({
      id: t.id,
      txType: t.txType,
      quantity: t.quantity,
      description: t.description,
      createdAt: t.createdAt.toISOString(),
      item: t.item,
    }));
  } catch {
    // Graceful empty state when DB not connected
  }

  return (
    <div className="public051 min-h-screen">
      <PublicNav />
      <main
        id="main-content"
        className="mx-auto max-w-7xl px-4 py-8 pb-24 lg:pb-10 sm:px-6 space-y-6"
      >
        <PublicPageHero
          kicker="Logistik Brangkas — Hanya Lihat"
          title="Etalase"
          accent="Inventory"
          description="Stok publik brangkas keluarga. Amunisi dan kevlar dirahasiakan dalam War Mode — jumlahnya hanya untuk bendahara."
        />

        <InventoryClient items={items} transactions={transactions} />
      </main>
    </div>
  );
}
