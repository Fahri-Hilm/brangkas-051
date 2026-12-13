import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  const isProduction = process.env.NODE_ENV === "production";
  const isLocalDb =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  const pool =
    globalForPrisma.pgPool ??
    new Pool({
      connectionString,
      ssl: isProduction && !isLocalDb ? { rejectUnauthorized: false } : undefined,
      max: 5,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 10000,
    });

  if (!globalForPrisma.pgPool) {
    pool.on("error", (err) => {
      console.error("[PG Pool Error]", err);
    });
  }

  if (!isProduction) {
    globalForPrisma.pgPool = pool;
  }

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
