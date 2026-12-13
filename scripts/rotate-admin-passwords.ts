import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to rotate admin passwords.");
}

const rotations = [
  {
    username: "owner051",
    envName: "ROTATE_OWNER_PASSWORD",
    password: process.env.ROTATE_OWNER_PASSWORD,
  },
  {
    username: "bendahara051",
    envName: "ROTATE_BENDAHARA_PASSWORD",
    password: process.env.ROTATE_BENDAHARA_PASSWORD,
  },
].filter((rotation) => rotation.password);

if (rotations.length === 0) {
  throw new Error(
    "Set ROTATE_OWNER_PASSWORD and/or ROTATE_BENDAHARA_PASSWORD before running this script."
  );
}

for (const rotation of rotations) {
  if (
    !rotation.password ||
    rotation.password.length < 12 ||
    rotation.password.length > 128
  ) {
    throw new Error(
      `${rotation.envName} must be a 12-128 character password.`
    );
  }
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

async function main(): Promise<void> {
  for (const rotation of rotations) {
    const user = await prisma.user.findUnique({
      where: { username: rotation.username },
      select: { id: true, displayName: true },
    });

    if (!user) {
      throw new Error(`Admin account ${rotation.username} does not exist.`);
    }

    const passwordHash = await bcrypt.hash(rotation.password as string, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          isActive: true,
          tokenVersion: { increment: 1 },
        },
      }),
      prisma.auditLog.create({
        data: {
          actorName: "System maintenance",
          action: "ADMIN_PASSWORD_ROTATED",
          entityType: "User",
          entityId: user.id,
          newValue: { username: rotation.username, sessionsRevoked: true },
          reason: "Manual admin password rotation",
        },
      }),
    ]);

    console.log(
      `Rotated password and revoked existing sessions for ${rotation.username}.`
    );
  }
}

main()
  .catch((error) => {
    console.error("Password rotation failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
