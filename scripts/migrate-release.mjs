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

function runPrismaCaptured(args) {
  const result = spawnSync("npx", ["prisma", ...args], {
    encoding: "utf8",
    env: process.env,
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  return {
    status: result.status ?? 1,
    output: `${result.stdout ?? ""}\n${result.stderr ?? ""}`,
  };
}

async function withClient(callback) {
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
    return await callback(client);
  } finally {
    await client.end();
  }
}

async function baselineIsRecorded() {
  return withClient(async (client) => {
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
  });
}

async function assertNoFinancialUniqueDuplicates() {
  await withClient(async (client) => {
    for (const column of ["reversalOfId", "idempotencyKey"]) {
      const exists = await client.query(
        `SELECT 1
         FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = 'financial_transactions'
           AND column_name = $1`,
        [column]
      );
      if (exists.rowCount === 0) continue;

      const duplicates = await client.query(
        `SELECT COUNT(*)::int AS groups
         FROM (
           SELECT "${column}"
           FROM "financial_transactions"
           WHERE "${column}" IS NOT NULL
           GROUP BY "${column}"
           HAVING COUNT(*) > 1
         ) duplicate_groups`
      );
      const groups = duplicates.rows[0]?.groups ?? 0;
      if (groups > 0) {
        throw new Error(
          `financial_transactions.${column} has ${groups} duplicate value group(s); resolve them before adding the unique constraint`
        );
      }
    }
  });
}

async function synchronizeExistingSchema() {
  const firstAttempt = runPrismaCaptured(["db", "push"]);
  if (firstAttempt.status === 0) return;

  const warningLines = firstAttempt.output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("•"));
  const onlyKnownUniqueWarnings =
    warningLines.length > 0 &&
    warningLines.every(
      (line) =>
        line.includes("A unique constraint covering the columns") &&
        line.includes("on the table `financial_transactions`") &&
        (line.includes("`[reversalOfId]`") ||
          line.includes("`[idempotencyKey]`"))
    );

  if (
    !onlyKnownUniqueWarnings ||
    !firstAttempt.output.includes("--accept-data-loss")
  ) {
    throw new Error(
      `prisma db push failed with exit ${firstAttempt.status}; refusing automatic --accept-data-loss for unrecognized schema changes`
    );
  }

  // Prisma labels adding a unique constraint as possible data loss because
  // existing duplicates would make it fail. The columns are new in the
  // baseline transition, but verify duplicates explicitly before retrying.
  await assertNoFinancialUniqueDuplicates();
  console.log(
    "No duplicate financial reversal/idempotency values found; retrying schema synchronization."
  );
  runPrisma(["db", "push", "--accept-data-loss"]);
}

try {
  if (!(await baselineIsRecorded())) {
    // One-time transition from db-push-managed databases. Synchronize the
    // existing schema first, then record the baseline without replaying it
    // over live tables. Later releases take the migrate-deploy path below.
    console.log("Baseline migration not recorded; synchronizing existing schema.");
    await synchronizeExistingSchema();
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
