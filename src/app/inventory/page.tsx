import React from "react";
import { Package, ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { RevealOnScroll, TextReveal } from "@/components/SceneMotion";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PublicInventoryPage() {
  let items: Awaited<ReturnType<typeof prisma.inventoryItem.findMany>> = [];
  let transactions: Array<{
    id: string;
    txType: "IN" | "OUT" | "ADJUSTMENT";
    quantity: number;
    description: string;
    createdAt: Date;
    item: { name: string; unit: string };
  }> = [];

  try {
    items = await prisma.inventoryItem.findMany({
      where: { publicVisible: true },
      orderBy: [{ currentQuantity: "desc" }, { name: "asc" }],
    });
    transactions = await prisma.inventoryTransaction.findMany({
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
  } catch {
    // Graceful empty state when DB not connected
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
            BRANGKAS LOGISTICS (READ-ONLY)
          </p>
          <TextReveal
            as="h1"
            className="font-display text-3xl sm:text-4xl tracking-wider uppercase"
          >
            Family Inventory
          </TextReveal>
        </div>

        <RevealOnScroll y={22} staggerChildren=".inv-card">
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="inv-card rounded-lg bg-[#191919] metal-border card-interactive p-5"
            >
              <div className="flex items-center justify-between text-[#999999] mb-2">
                <span className="font-mono text-[10px] uppercase tracking-wider">
                  {item.category.replace("_", " ")}
                </span>
                <Package className="h-4 w-4 text-[#A71924]" />
              </div>
              <h2 className="font-display text-xl tracking-wide text-[#F2F0EC]">
                {item.name}
              </h2>
              <p className="font-mono text-3xl font-bold text-[#F2F0EC] mt-2">
                {item.currentQuantity.toLocaleString("id-ID")}{" "}
                <span className="text-xs font-normal text-[#999999]">
                  {item.unit}
                </span>
              </p>
              <p className="font-mono text-[11px] text-[#666666] mt-3">
                Updated: {new Date(item.updatedAt).toLocaleString("id-ID")}
              </p>
            </div>
          ))}
        </section>
        </RevealOnScroll>

        <RevealOnScroll y={24} delayMs={80}>
        <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
          <h2 className="font-display text-xl tracking-wider uppercase mb-4">
            Stock Movement History
          </h2>
          {transactions.length === 0 ? (
            <p className="text-sm text-[#666666] py-6 text-center">
              No public inventory movements recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {transactions.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5">
                      {t.txType === "IN" ? (
                        <ArrowDownLeft className="h-4 w-4 text-[#36B56B]" />
                      ) : t.txType === "OUT" ? (
                        <ArrowUpRight className="h-4 w-4 text-[#D94B4B]" />
                      ) : (
                        <SlidersHorizontal className="h-4 w-4 text-[#E4B94D]" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-[#F2F0EC]">
                        {t.item.name} —{" "}
                        <span className="font-mono">
                          {t.txType === "OUT" ? "-" : "+"}
                          {Math.abs(t.quantity).toLocaleString("id-ID")}{" "}
                          {t.item.unit}
                        </span>
                      </p>
                      <p className="text-xs text-[#999999]">{t.description}</p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#666666]">
                    {new Date(t.createdAt).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
        </RevealOnScroll>
      </main>
    </div>
  );
}
