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

  // Preflight: admin passwords are never defaulted.
  // A missing account is created only from an explicitly supplied env value.
  // Existing accounts keep their current password; use the rotation script
  // when a production password must change.
  const [existingOwner, existingBendahara] = await Promise.all([
    prisma.user.findUnique({
      where: { username: "owner051" },
      select: { id: true, passwordHash: true },
    }),
    prisma.user.findUnique({
      where: { username: "bendahara051" },
      select: { id: true, passwordHash: true },
    }),
  ]);

  function requiredSeedPassword(
    envName: "SEED_OWNER_PASSWORD" | "SEED_BENDAHARA_PASSWORD",
    accountExists: boolean
  ): string | null {
    const value = process.env[envName];
    if (accountExists) return null;
    if (!value || value.length < 12 || value.length > 128) {
      throw new Error(
        `${envName} must be set to a 12-128 character password before seeding a missing admin account.`
      );
    }
    return value;
  }

  const ownerSeedPassword = requiredSeedPassword(
    "SEED_OWNER_PASSWORD",
    Boolean(existingOwner)
  );
  const bendaharaSeedPassword = requiredSeedPassword(
    "SEED_BENDAHARA_PASSWORD",
    Boolean(existingBendahara)
  );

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

  // 2. Default Owner & Bendahara accounts (validated above).
  const ownerHash =
    existingOwner?.passwordHash ??
    (await bcrypt.hash(ownerSeedPassword as string, 12));
  const bendaharaHash =
    existingBendahara?.passwordHash ??
    (await bcrypt.hash(bendaharaSeedPassword as string, 12));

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

  // 3. Official 6 Hood Ranks (Prospek -> Ketua)
  const rankMap = new Map<string, string>();
  for (const r of OFFICIAL_DEFAULT_HOOD_RANKS) {
    const rank = await prisma.hoodRank.upsert({
      where: { order: r.order },
      update: {
        name: r.name,
        badgeColor: r.badgeColor,
      },
      create: {
        order: r.order,
        name: r.name,
        minXp: null,
        badgeColor: r.badgeColor,
      },
    });
    rankMap.set(r.name, rank.id);
  }
  const prospekRankId = rankMap.get("Prospek") ?? null;
  if (prospekRankId) {
    await prisma.member.updateMany({
      where: { currentRank: { order: { gt: 6 } } },
      data: { currentRankId: prospekRankId },
    });
  }
  await prisma.hoodRank.deleteMany({
    where: { order: { gt: 6 } },
  });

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
      key: "contribution_item_daun_kanabis",
      value: "Daun Ganja",
      description: "Exact inventory item credited for Daun Kanabis contributions",
    },
    {
      key: "contribution_item_material",
      value: "Material",
      description: "Exact inventory item credited for Material contributions",
    },
    {
      key: "allow_multiple_bendahara",
      value: "true",
      description: "Whether Owner allows multiple Bendahara/Admin accounts",
    },
    {
      key: "low_stock_thresholds",
      value: JSON.stringify({
        AMMO: 100,
        KEVLAR: 5,
        MATERIAL: 200,
        DAUN_KANABIS: 100,
      }),
      description:
        "Low-stock alert thresholds as JSON; keys are item names or categories, 0 disables",
    },
    {
      key: "weekly_cash_target_ic",
      value: "0",
      description:
        "Weekly verified Uang IC target shown on the dashboard; 0 hides the target",
    },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 5. Inventory Items (from Lemari Badside + Official Categories)
  await prisma.inventoryItem.deleteMany({
    where: { name: "Daun Kanabis", currentQuantity: 0 },
  });

  const initialItems = [
    {
      name: "Daun Ganja",
      category: "DAUN_KANABIS" as const,
      unit: "pcs",
      initialQty: 1,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Marijuana",
      category: "DAUN_KANABIS" as const,
      unit: "pcs",
      initialQty: 93,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Heroin",
      category: "OTHER_EQUIPMENT" as const,
      unit: "pcs",
      initialQty: 97,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Sabu",
      category: "OTHER_EQUIPMENT" as const,
      unit: "pcs",
      initialQty: 3,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Material",
      category: "MATERIAL" as const,
      unit: "pcs",
      initialQty: 3105,
      publicVisible: true,
      notes: "Setoran mingguan Method B (200–250) & stok Lemari Badside",
    },
    {
      name: "Olahan Metal",
      category: "MATERIAL" as const,
      unit: "pcs",
      initialQty: 624,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Batu",
      category: "MATERIAL" as const,
      unit: "pcs",
      initialQty: 186,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Plastik",
      category: "MATERIAL" as const,
      unit: "pcs",
      initialQty: 2092,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Kevlar",
      category: "KEVLAR" as const,
      unit: "unit",
      initialQty: 12,
      publicVisible: true,
      notes: "Stok awal Lemari Badside (aturan setoran menyusul)",
    },
    {
      name: "Ammo",
      category: "AMMO" as const,
      unit: "butir",
      initialQty: 0,
      publicVisible: true,
      notes: "Harga resmi: 50 Ammo = $17.500 IC",
    },
    {
      name: "Jerigen",
      category: "OTHER_EQUIPMENT" as const,
      unit: "pcs",
      initialQty: 1,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Sampah Makanan",
      category: "OTHER_EQUIPMENT" as const,
      unit: "pcs",
      initialQty: 55,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Umpan Lv2",
      category: "OTHER_EQUIPMENT" as const,
      unit: "pcs",
      initialQty: 90,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
    {
      name: "Botol",
      category: "OTHER_EQUIPMENT" as const,
      unit: "pcs",
      initialQty: 159,
      publicVisible: true,
      notes: "Stok awal Lemari Badside",
    },
  ];

  for (const item of initialItems) {
    const invItem = await prisma.inventoryItem.upsert({
      where: { name: item.name },
      update: {},
      create: {
        name: item.name,
        category: item.category,
        unit: item.unit,
        publicVisible: item.publicVisible,
        notes: item.notes,
      },
    });

    if (item.initialQty > 0) {
      const idempotencyKey = `seed:lemari-badside:${item.name}`;
      const existingTx = await prisma.inventoryTransaction.findUnique({
        where: { idempotencyKey },
      });
      if (!existingTx) {
        await prisma.$transaction([
          prisma.inventoryTransaction.create({
            data: {
              itemId: invItem.id,
              quantity: item.initialQty,
              txType: "IN",
              description: "Stok awal Lemari Badside",
              idempotencyKey,
              publicVisible: true,
              userId: ownerUser.id,
            },
          }),
          prisma.inventoryItem.update({
            where: { id: invItem.id },
            data: { currentQuantity: { increment: item.initialQty } },
          }),
        ]);
      }
    }
  }

  // 6. Current Weekly Period (Asia/Jakarta, Friday 00:00 -> Thursday 23:59 WIB)
  const bounds = getJakartaWeekBounds();
  const currentPeriod = await prisma.contributionPeriod.upsert({
    where: { weekKey: bounds.weekKey },
    update: {
      label: bounds.label,
      startAt: bounds.startAt,
      endAt: bounds.endAt,
    },
    create: {
      weekKey: bounds.weekKey,
      label: bounds.label,
      startAt: bounds.startAt,
      endAt: bounds.endAt,
      isClosed: false,
    },
  });

  // 7. Seed 39 Roster Members from Averon Roleplay Manage Rank
  const rosterMembers: Array<{ rpNickname: string; rankName: string }> = [
    // Page 1/4
    { rpNickname: "Dextren_Trejenith", rankName: "Ketua" },
    { rpNickname: "Jack_North", rankName: "Wakil" },
    { rpNickname: "Ghiovanny_Osvaldo", rankName: "Wakil" },
    { rpNickname: "Jamie_Tovel", rankName: "Wakil" },
    { rpNickname: "Stephan_Louis", rankName: "Wakil" },
    { rpNickname: "Connie_Camden", rankName: "Wakil" },
    { rpNickname: "Theron_Smith", rankName: "Penasihat" },
    { rpNickname: "Ompayy_Youu", rankName: "Penasihat" },
    { rpNickname: "Bryan_Delacruz", rankName: "Penasihat" },
    { rpNickname: "Jamial_Demarcus", rankName: "Penasihat" },
    // Page 2/4
    { rpNickname: "Ajax_Kennedy", rankName: "Senior" },
    { rpNickname: "Maveynaa_Grewynaa", rankName: "Senior" },
    { rpNickname: "Felix_Greyson", rankName: "Senior" },
    { rpNickname: "Chall_LosQuerta", rankName: "Senior" },
    { rpNickname: "Rebecca_Eugene", rankName: "Senior" },
    { rpNickname: "Alejandro_Francisco", rankName: "Senior" },
    { rpNickname: "Rex_Enggelbert", rankName: "Senior" },
    { rpNickname: "Lorez_Felancy", rankName: "Senior" },
    { rpNickname: "Theodore_Harvey", rankName: "Senior" },
    { rpNickname: "Petter_Slayerr", rankName: "Senior" },
    // Page 3/4
    { rpNickname: "Charlie_Domini", rankName: "Senior" },
    { rpNickname: "Flip_Swift", rankName: "Senior" },
    { rpNickname: "Kent_Quarts", rankName: "Senior" },
    { rpNickname: "Theo_Brooks", rankName: "Senior" },
    { rpNickname: "Jack_Luis", rankName: "Senior" },
    { rpNickname: "Brad_Pit", rankName: "Senior" },
    { rpNickname: "Deja_Kamari", rankName: "Senior" },
    { rpNickname: "Lexi_Morthena", rankName: "Senior" },
    { rpNickname: "Matheus_Guilherme", rankName: "Senior" },
    { rpNickname: "Dadang_Roxy", rankName: "Junior" },
    // Page 4/4
    { rpNickname: "Finn_Pevs", rankName: "Junior" },
    { rpNickname: "Alexander_Akibara", rankName: "Prospek" },
    { rpNickname: "Abymanyu_Pasirloka", rankName: "Prospek" },
    { rpNickname: "Lil_Newgate", rankName: "Prospek" },
    { rpNickname: "Ario_Seto", rankName: "Prospek" },
    { rpNickname: "Nathan_Tijoe", rankName: "Prospek" },
    { rpNickname: "Gthang_Willow", rankName: "Prospek" },
    { rpNickname: "Nikolas_Lucifer", rankName: "Prospek" },
    { rpNickname: "Julian_Goodman", rankName: "Prospek" },
  ];

  const seededMembers: Array<{ id: string }> = [];
  for (const rm of rosterMembers) {
    const rankId = rankMap.get(rm.rankName) ?? prospekRankId;
    const m = await prisma.member.upsert({
      where: { rpNickname: rm.rpNickname },
      update: {},
      create: {
        rpNickname: rm.rpNickname,
        status: "ACTIVE",
        currentRankId: rankId,
        createdById: ownerUser.id,
      },
      select: { id: true },
    });
    seededMembers.push(m);
  }

  if (seededMembers.length > 0) {
    await prisma.contribution.createMany({
      data: seededMembers.map((m) => ({
        memberId: m.id,
        periodId: currentPeriod.id,
        status: "PENDING",
        quantity: 0,
      })),
      skipDuplicates: true,
    });
  }

  // 8. Initial Announcement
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

  // Ensure any remaining null rank gets Prospek
  if (prospekRankId) {
    await prisma.member.updateMany({
      where: { currentRankId: null },
      data: { currentRankId: prospekRankId },
    });
  }

  // 9. Initial Verified Contributions (Bryan, Maveynaa, Rex, Matheus)
  const verifiedDeposits: Array<{
    rpNickname: string;
    method: "DAUN_KANABIS" | "MATERIAL";
    quantity: number;
    inventoryItemName: string;
    notes: string;
  }> = [
    {
      rpNickname: "Bryan_Delacruz",
      method: "DAUN_KANABIS",
      quantity: 100,
      inventoryItemName: "Daun Ganja",
      notes: "Setoran Daun Ganja 100",
    },
    {
      rpNickname: "Maveynaa_Grewynaa",
      method: "DAUN_KANABIS",
      quantity: 100,
      inventoryItemName: "Daun Ganja",
      notes: "Setoran Daun Ganja 100",
    },
    {
      rpNickname: "Rex_Enggelbert",
      method: "MATERIAL",
      quantity: 400,
      inventoryItemName: "Material",
      notes: "Setoran Material 400 (2 week)",
    },
    {
      rpNickname: "Matheus_Guilherme",
      method: "DAUN_KANABIS",
      quantity: 100,
      inventoryItemName: "Daun Ganja",
      notes: "Setoran Daun Ganja 100",
    },
  ];

  for (const dep of verifiedDeposits) {
    const member = await prisma.member.findUnique({
      where: { rpNickname: dep.rpNickname },
    });
    if (!member) continue;

    const contrib = await prisma.contribution.upsert({
      where: {
        memberId_periodId: {
          memberId: member.id,
          periodId: currentPeriod.id,
        },
      },
      update: {},
      create: {
        memberId: member.id,
        periodId: currentPeriod.id,
        status: "PENDING",
        quantity: 0,
      },
    });

    if (contrib.status !== "COMPLETE") {
      const now = new Date();
      await prisma.contribution.update({
        where: { id: contrib.id },
        data: {
          method: dep.method,
          quantity: dep.quantity,
          status: "COMPLETE",
          submittedAt: now,
          verifiedAt: now,
          recordedById: ownerUser.id,
          verifiedById: ownerUser.id,
          notes: dep.notes,
        },
      });
    }

    // Grant +100 XP idempotently
    const xpKey = `${member.id}:${currentPeriod.id}:WEEKLY`;
    const existingXp = await prisma.xpTransaction.findUnique({
      where: { uniqueRewardKey: xpKey },
    });
    if (!existingXp) {
      await prisma.$transaction([
        prisma.xpTransaction.create({
          data: {
            memberId: member.id,
            periodId: currentPeriod.id,
            amount: 100,
            txType: "WEEKLY_REWARD",
            reason: dep.notes,
            uniqueRewardKey: xpKey,
            createdById: ownerUser.id,
          },
        }),
        prisma.member.update({
          where: { id: member.id },
          data: {
            totalXp: { increment: 100 },
            weeklyStreak: { increment: 1 },
          },
        }),
      ]);
    }

    // Add to inventory idempotently
    const invKey = `seed:contrib:${member.rpNickname}:${currentPeriod.weekKey}`;
    const existingInv = await prisma.inventoryTransaction.findUnique({
      where: { idempotencyKey: invKey },
    });
    if (!existingInv) {
      const invItem = await prisma.inventoryItem.findUnique({
        where: { name: dep.inventoryItemName },
      });
      if (invItem) {
        await prisma.$transaction([
          prisma.inventoryTransaction.create({
            data: {
              itemId: invItem.id,
              quantity: dep.quantity,
              txType: "IN",
              description: `${dep.notes} — ${dep.rpNickname}`,
              relatedRef: contrib.id,
              idempotencyKey: invKey,
              publicVisible: true,
              userId: ownerUser.id,
            },
          }),
          prisma.inventoryItem.update({
            where: { id: invItem.id },
            data: { currentQuantity: { increment: dep.quantity } },
          }),
        ]);
      }
    }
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
