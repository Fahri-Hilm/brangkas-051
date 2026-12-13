import { spawnSync } from "node:child_process";
import pg from "pg";

const BASELINE_MIGRATION = "20261213000000_baseline";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.log("DATABASE_URL is not set; skipping database migration.");
  process.exit(0);
}

function runPrisma(args) {
  const result = spawnSync("npx", ["prisma", ...args], {
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`prisma ${args.join(" ")} failed with exit ${result.status}`);
  }
}

async function baselineIsRecorded() {
  const isLocal =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  const client = new pg.Client({
    connectionString: databaseUrl,
    ssl:
      process.env.NODE_ENV === "production" && !isLocal
        ? { rejectUnauthorized: false }
        : undefined,
  });

  await client.connect();
  try {
    const table = await client.query(
      "SELECT to_regclass('public._prisma_migrations') AS name"
    );
    if (!table.rows[0]?.name) return false;

    const migration = await client.query(
      `SELECT 1
       FROM "_prisma_migrations"
       WHERE migration_name = $1
         AND finished_at IS NOT NULL
         AND rolled_back_at IS NULL
       LIMIT 1`,
      [BASELINE_MIGRATION]
    );
    return migration.rowCount > 0;
  } finally {
    await client.end();
  }
}

try {
  if (!(await baselineIsRecorded())) {
    // One-time transition from db-push-managed databases. Synchronize the
    // existing schema first, then record the baseline without replaying it
    // over live tables. Later releases take the migrate-deploy path below.
    console.log("Baseline migration not recorded; synchronizing existing schema.");
    runPrisma(["db", "push"]);
    runPrisma(["migrate", "resolve", "--applied", BASELINE_MIGRATION]);
  }

  runPrisma(["migrate", "deploy"]);
} catch (error) {
  console.error(
    JSON.stringify({
      level: "error",
      event: "database_migration_failed",
      message: error instanceof Error ? error.message : String(error),
    })
  );
  process.exit(1);
}
