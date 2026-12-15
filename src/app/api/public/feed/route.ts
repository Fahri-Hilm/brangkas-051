import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logError } from "@/lib/logger";
import { SENSITIVE_PUBLIC_CATEGORIES } from "@/lib/public-inventory";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";
import { AuthError } from "@/lib/auth";
import {
  mergePublicFeed,
  parseFeedLimit,
  toPublicFeedAnnouncement,
  toPublicFeedContribution,
  toPublicFeedInventory,
} from "@/lib/public-feed";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/feed?limit=20 — public-safe live activity.
 *
 * Whitelist only (see lib/public-feed.ts):
 * - verified COMPLETE/LATE contributions: display name + method +
 *   amount + verified/submitted time. Never proofUrl/proof/notes.
 * - published announcements: title + excerpt + published time.
 * - public inventory movements excluding AMMO/KEVLAR (query filter
 *   + mapper filter): item name + movement + quantity/unit. Never
 *   description/relatedRef/user.
 * No usernames, emails, member ids, or sensitive quantities.
 */
export async function GET(request: Request) {
  try {
    await requireMemberAccessForApi();
    const limit = parseFeedLimit(
      new URL(request.url).searchParams.get("limit")
    );
    // Over-fetch each source so the merged newest-first slice is fair.
    const take = Math.min(50, limit * 2);

    const [contributions, announcements, inventoryTxs] = await Promise.all([
      prisma.contribution.findMany({
        where: {
          status: { in: ["COMPLETE", "LATE"] },
          method: { not: null },
        },
        orderBy: [
          { verifiedAt: { sort: "desc", nulls: "last" } },
          { submittedAt: "desc" },
        ],
        take,
        select: {
          id: true,
          status: true,
          method: true,
          quantity: true,
          verifiedAt: true,
          submittedAt: true,
          member: { select: { rpNickname: true } },
        },
      }),
      prisma.announcement.findMany({
        where: { status: "PUBLISHED", publishedAt: { not: null } },
        orderBy: { publishedAt: "desc" },
        take,
        select: {
          id: true,
          title: true,
          content: true,
          category: true,
          publishedAt: true,
        },
      }),
      prisma.inventoryTransaction.findMany({
        where: {
          publicVisible: true,
          item: {
            publicVisible: true,
            category: { notIn: [...SENSITIVE_PUBLIC_CATEGORIES] },
          },
        },
        orderBy: { createdAt: "desc" },
        take,
        select: {
          id: true,
          txType: true,
          quantity: true,
          createdAt: true,
          item: { select: { name: true, unit: true, category: true } },
        },
      }),
    ]);

    const items = mergePublicFeed(
      [
        contributions.map(toPublicFeedContribution),
        announcements.map(toPublicFeedAnnouncement),
        inventoryTxs.map(toPublicFeedInventory),
      ],
      limit
    );

    return NextResponse.json(
      { items, generatedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } }
      );
    }
    logError("public_feed_error", error);
    return NextResponse.json(
      { error: "Failed to load public feed" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
