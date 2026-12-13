import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import {
  OFFICIAL_DEFAULT_HOOD_RANKS,
  getJakartaWeekBounds,
} from "../src/lib/rules";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run seed.");
}

const isProduction = process.env.NODE_ENV === "production";
const isLocalDb =
  connectionString.includes("localhost") ||
  connectionString.includes("127.0.0.1");

const pool = new Pool({
  connectionString,
  ssl: isProduction && !isLocalDb ? { rejectUnauthorized: false } : undefined,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding BRANGKAS 051 — SEX MONEY MURDER database...");

  // 1. Roles
  const ownerRole = await prisma.role.upsert({
    where: { name: "OWNER" },
    update: {},
    create: {
      name: "OWNER",
      description: "Full administrative control over 051 Family Management",
    },
  });

  const bendaharaRole = await prisma.role.upsert({
    where: { name: "BENDAHARA" },
    update: {},
    create: {
      name: "BENDAHARA",
      description: "Treasurer / Admin for contributions, inventory, and transactions",
    },
  });

  // 2. Default Owner & Bendahara accounts (change passwords immediately in production)
  const ownerHash = await bcrypt.hash(
    process.env.SEED_OWNER_PASSWORD || "051Owner!2026",
    12
  );
  const bendaharaHash = await bcrypt.hash(
    process.env.SEED_BENDAHARA_PASSWORD || "051Bendahara!2026",
    12
  );

  const ownerUser = await prisma.user.upsert({
    where: { username: "owner051" },
    update: {},
    create: {
      username: "owner051",
      displayName: "051 OG Owner",
      passwordHash: ownerHash,
      roleId: ownerRole.id,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { username: "bendahara051" },
    update: {},
    create: {
      username: "bendahara051",
      displayName: "051 Bendahara",
      passwordHash: bendaharaHash,
      roleId: bendaharaRole.id,
      isActive: true,
    },
  });

  // 3. Official Default Hood Ranks (thresholds left configurable by Owner)
  let newFaceRankId: string | null = null;
  for (const r of OFFICIAL_DEFAULT_HOOD_RANKS) {
    const rank = await prisma.hoodRank.upsert({
      where: { order: r.order },
      update: {},
      create: {
        order: r.order,
        name: r.name,
        minXp: r.order === 1 ? 0 : null,
        badgeColor: r.badgeColor,
      },
    });
    if (r.order === 1) newFaceRankId = rank.id;
  }

  // 4. Configurable System Settings (Section 29 Open Decisions)
  const defaultSettings = [
    {
      key: "late_preserves_streak",
      value: "false",
      description: "Whether late contributions preserve weekly streaks",
    },
    {
      key: "late_grace_period_hours",
      value: "0",
      description: "Grace period in hours after Sunday 23:59 WIB before marking late",
    },
    {
      key: "public_financial_visibility",
      value: "SUMMARY_ONLY",
      description: "Public visibility for internal financial records (HIDDEN | SUMMARY_ONLY | PUBLIC_VERIFIED)",
    },
    {
      key: "kevlar_rules_note",
      value: "Informasi menyusul sesuai keputusan resmi Owner.",
      description: "Official rule note for Kevlar & additional equipment",
    },
    {
      key: "allow_multiple_bendahara",
      value: "true",
      description: "Whether Owner allows multiple Bendahara/Admin accounts",
    },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 5. Inventory Items
  const initialItems = [
    {
      name: "Daun Kanabis",
      category: "DAUN_KANABIS" as const,
      unit: "gram",
      publicVisible: true,
      notes: "Setoran mingguan Method A (100–150)",
    },
    {
      name: "Material",
      category: "MATERIAL" as const,
      unit: "pcs",
      publicVisible: true,
      notes: "Setoran mingguan Method B (200–250)",
    },
    {
      name: "Ammo",
      category: "AMMO" as const,
      unit: "butir",
      publicVisible: true,
      notes: "Harga resmi: 50 Ammo = $17.500 IC",
    },
    {
      name: "Kevlar",
      category: "KEVLAR" as const,
      unit: "unit",
      publicVisible: true,
      notes: "Informasi menyusul",
    },
  ];

  for (const item of initialItems) {
    await prisma.inventoryItem.upsert({
      where: { name: item.name },
      update: {},
      create: item,
    });
  }

  // 6. Current Weekly Period (Asia/Jakarta)
  const bounds = getJakartaWeekBounds();
  await prisma.contributionPeriod.upsert({
    where: { weekKey: bounds.weekKey },
    update: {},
    create: {
      weekKey: bounds.weekKey,
      label: bounds.label,
      startAt: bounds.startAt,
      endAt: bounds.endAt,
      isClosed: false,
    },
  });

  // 7. Initial Announcement
  const existingAnnouncements = await prisma.announcement.count();
  if (existingAnnouncements === 0) {
    await prisma.announcement.create({
      data: {
        title: "BRANGKAS 051 — PORTAL RESMI KELUARGA",
        content:
          "Selamat datang di portal administrasi internal 051 Sex Money Murder. Seluruh anggota dapat memantau status setoran mingguan, stok brangkas, XP, Hood Rank, dan leaderboard secara transparan.",
        category: "IMPORTANT_NOTICE",
        status: "PUBLISHED",
        publishedAt: new Date(),
        authorId: ownerUser.id,
      },
    });
  }

  // Ensure New Face rank exists
  if (newFaceRankId) {
    await prisma.member.updateMany({
      where: { currentRankId: null },
      data: { currentRankId: newFaceRankId },
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
