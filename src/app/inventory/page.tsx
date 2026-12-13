import React from "react";
import { PublicNav } from "@/components/PublicNav";
import { TextReveal } from "@/components/SceneMotion";
import {
  InventoryClient,
  type InventoryItemView,
  type InventoryTxView,
} from "@/components/InventoryClient";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PublicInventoryPage() {
  let items: InventoryItemView[] = [];
  let transactions: InventoryTxView[] = [];

  try {
    const rawItems = await prisma.inventoryItem.findMany({
      where: { publicVisible: true },
      orderBy: [{ currentQuantity: "desc" }, { name: "asc" }],
    });
    items = rawItems.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      currentQuantity: i.currentQuantity,
      unit: i.unit,
      updatedAt: i.updatedAt.toISOString(),
    }));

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
        item: { select: { name: true, unit: true } },
      },
    });
    transactions = rawTxs.map((t) => ({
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
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main
        id="main-content"
        className="mx-auto max-w-7xl px-4 py-8 pb-24 lg:pb-10 sm:px-6 space-y-6"
      >
        <div className="border-l-2 border-[#A71924] pl-3">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E32935]">
            BRANGKAS LOGISTICS (READ-ONLY)
          </p>
          <TextReveal
            as="h1"
            className="font-display text-3xl sm:text-4xl tracking-wider uppercase"
          >
            Family Inventory
          </TextReveal>
        </div>

        <InventoryClient items={items} transactions={transactions} />
      </main>
    </div>
  );
}
