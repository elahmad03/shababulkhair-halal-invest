/**
 * enableAutoInvest.ts
 *
 * Idempotent CLI script to enable `autoReinvest = true` for all users.
 *
 * Behavior:
 *   1. Scans users in cursor-paginated batches.
 *   2. Skips any user whose `UserPreference.autoReinvest` is already `true`.
 *   3. Updates users with `UserPreference.autoReinvest === false` to `true`.
 *   4. Creates `UserPreference` (`autoReinvest: true`) for users without a preference row.
 *
 * Usage:
 *   pnpm run script:enable-autoinvest -- --dry-run
 *   pnpm run script:enable-autoinvest
 *   NODE_ENV=production pnpm run script:enable-autoinvest -- --dry-run
 *   NODE_ENV=production pnpm run script:enable-autoinvest
 *   NODE_ENV=production node dist/src/scripts/enableAutoInvest.js --batch-size=200
 */

import { AccountStatus } from "@prisma/client";
import { env } from "../config";
import { logger } from "../config/logger";
import { prisma } from "../config/prisma";

export interface EnableAutoInvestOptions {
  dryRun: boolean;
  activeOnly: boolean;
  batchSize: number;
  help: boolean;
}

export interface EnableAutoInvestSummary {
  dryRun: boolean;
  activeOnly: boolean;
  batchSize: number;
  batchesProcessed: number;
  totalScanned: number;
  skippedAlreadyTrue: number;
  updatedFromFalse: number;
  createdPreference: number;
  durationMs: number;
}

interface UserScanRow {
  id: string;
  email: string;
  status: AccountStatus;
  preferences: {
    id: string;
    autoReinvest: boolean;
  } | null;
}

interface TransactionClient {
  userPreference: {
    updateMany(args: {
      where: { userId: { in: string[] }; autoReinvest: boolean };
      data: { autoReinvest: boolean };
    }): Promise<{ count: number }>;
    createMany(args: {
      data: Array<{
        userId: string;
        autoReinvest: boolean;
        autoWithdrawProfit: boolean;
        autoWithdrawBankAccountId: null;
      }>;
      skipDuplicates?: boolean;
    }): Promise<{ count: number }>;
  };
}

export interface AutoInvestDatabaseClient {
  user: {
    findMany(args: {
      where?: { status?: AccountStatus };
      take: number;
      skip?: number;
      cursor?: { id: string };
      orderBy: { id: "asc" };
      select: {
        id: true;
        email: true;
        status: true;
        preferences: {
          select: {
            id: true;
            autoReinvest: true;
          };
        };
      };
    }): Promise<UserScanRow[]>;
  };
  $transaction<T>(fn: (tx: TransactionClient) => Promise<T>): Promise<T>;
}

const DEFAULT_BATCH_SIZE = 100;
const MIN_BATCH_SIZE = 1;
const MAX_BATCH_SIZE = 1000;

export function parseCliArgs(argv: string[]): EnableAutoInvestOptions {
  let dryRun = false;
  let activeOnly = false;
  let batchSize = DEFAULT_BATCH_SIZE;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--") continue;

    if (arg === "--dry-run" || arg === "-d") {
      dryRun = true;
      continue;
    }

    if (arg === "--active-only") {
      activeOnly = true;
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      help = true;
      continue;
    }

    if (arg.startsWith("--batch-size=")) {
      const raw = arg.slice("--batch-size=".length);
      batchSize = parseBatchSize(raw);
      continue;
    }

    if (arg === "--batch-size") {
      const next = argv[i + 1];
      if (!next) {
        throw new Error("--batch-size requires a numeric value");
      }
      batchSize = parseBatchSize(next);
      i++;
      continue;
    }

    throw new Error(`Unknown argument: ${arg}. Run with --help to see options.`);
  }

  return { dryRun, activeOnly, batchSize, help };
}

function parseBatchSize(raw: string): number {
  const parsed = Number(raw);
  if (
    !Number.isInteger(parsed) ||
    parsed < MIN_BATCH_SIZE ||
    parsed > MAX_BATCH_SIZE
  ) {
    throw new Error(
      `--batch-size must be an integer between ${MIN_BATCH_SIZE} and ${MAX_BATCH_SIZE} (received "${raw}")`
    );
  }
  return parsed;
}

function printHelp(): void {
  console.log(`
Enable Auto-Invest Script — Shababul Khair

Sets UserPreference.autoReinvest = true for all users.
Users who already have autoReinvest = true are skipped.
Users with autoReinvest = false (or no preference record) are set to true.

Options:
  -d, --dry-run         Preview changes without modifying the database
      --active-only     Only process users with AccountStatus.ACTIVE
      --batch-size=<n>  Users per batch transaction (${MIN_BATCH_SIZE}-${MAX_BATCH_SIZE}, default ${DEFAULT_BATCH_SIZE})
  -h, --help            Show this help message

Examples:
  pnpm run script:enable-autoinvest -- --dry-run
  pnpm run script:enable-autoinvest
  NODE_ENV=production pnpm run script:enable-autoinvest -- --dry-run
  NODE_ENV=production pnpm run script:enable-autoinvest
`);
}

export async function runEnableAutoInvest(
  db: AutoInvestDatabaseClient,
  options: Omit<EnableAutoInvestOptions, "help">,
  onBatchProgress?: (summary: {
    batchNumber: number;
    batchCount: number;
    skipped: number;
    updatedFromFalse: number;
    createdPreference: number;
  }) => void
): Promise<EnableAutoInvestSummary> {
  const startedAt = Date.now();
  const where = options.activeOnly ? { status: AccountStatus.ACTIVE } : undefined;

  let cursorId: string | undefined;
  let batchesProcessed = 0;
  let totalScanned = 0;
  let skippedAlreadyTrue = 0;
  let updatedFromFalse = 0;
  let createdPreference = 0;

  while (true) {
    const users = await db.user.findMany({
      where,
      take: options.batchSize,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      orderBy: { id: "asc" },
      select: {
        id: true,
        email: true,
        status: true,
        preferences: {
          select: {
            id: true,
            autoReinvest: true,
          },
        },
      },
    });

    if (users.length === 0) break;

    batchesProcessed++;
    totalScanned += users.length;
    cursorId = users[users.length - 1].id;

    let batchSkipped = 0;
    const falsePreferenceUserIds: string[] = [];
    const missingPreferenceUserIds: string[] = [];

    for (const user of users) {
      if (user.preferences?.autoReinvest === true) {
        batchSkipped++;
        continue;
      }

      if (user.preferences && user.preferences.autoReinvest === false) {
        falsePreferenceUserIds.push(user.id);
        continue;
      }

      missingPreferenceUserIds.push(user.id);
    }

    skippedAlreadyTrue += batchSkipped;

    let batchUpdated = 0;
    let batchCreated = 0;

    if (options.dryRun) {
      batchUpdated = falsePreferenceUserIds.length;
      batchCreated = missingPreferenceUserIds.length;
    } else if (
      falsePreferenceUserIds.length > 0 ||
      missingPreferenceUserIds.length > 0
    ) {
      const result = await db.$transaction(async (tx) => {
        let updatedCount = 0;
        let createdCount = 0;

        if (falsePreferenceUserIds.length > 0) {
          const updated = await tx.userPreference.updateMany({
            where: {
              userId: { in: falsePreferenceUserIds },
              autoReinvest: false,
            },
            data: { autoReinvest: true },
          });
          updatedCount += updated.count;
        }

        if (missingPreferenceUserIds.length > 0) {
          const created = await tx.userPreference.createMany({
            data: missingPreferenceUserIds.map((userId) => ({
              userId,
              autoReinvest: true,
              autoWithdrawProfit: false,
              autoWithdrawBankAccountId: null,
            })),
            skipDuplicates: true,
          });
          createdCount += created.count;

          // If a row was inserted concurrently with autoReinvest=false, ensure it flips to true
          if (created.count < missingPreferenceUserIds.length) {
            const concurrentFlip = await tx.userPreference.updateMany({
              where: {
                userId: { in: missingPreferenceUserIds },
                autoReinvest: false,
              },
              data: { autoReinvest: true },
            });
            updatedCount += concurrentFlip.count;
          }
        }

        return { updatedCount, createdCount };
      });

      batchUpdated = result.updatedCount;
      batchCreated = result.createdCount;
    }

    updatedFromFalse += batchUpdated;
    createdPreference += batchCreated;

    onBatchProgress?.({
      batchNumber: batchesProcessed,
      batchCount: users.length,
      skipped: batchSkipped,
      updatedFromFalse: batchUpdated,
      createdPreference: batchCreated,
    });

    if (users.length < options.batchSize) break;
  }

  return {
    dryRun: options.dryRun,
    activeOnly: options.activeOnly,
    batchSize: options.batchSize,
    batchesProcessed,
    totalScanned,
    skippedAlreadyTrue,
    updatedFromFalse,
    createdPreference,
    durationMs: Date.now() - startedAt,
  };
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    return;
  }

  console.info("==================================================");
  console.info("  Shababul Khair — Enable Auto-Invest for Users   ");
  console.info("==================================================");
  console.info(`Environment : ${env.NODE_ENV}`);
  console.info(`Mode        : ${options.dryRun ? "DRY RUN (no changes saved)" : "LIVE UPDATE"}`);
  console.info(`Scope       : ${options.activeOnly ? "ACTIVE users only" : "All users"}`);
  console.info(`Batch size  : ${options.batchSize}`);
  console.info("--------------------------------------------------");

  try {
    await prisma.$connect();

    const summary = await runEnableAutoInvest(
      prisma as unknown as AutoInvestDatabaseClient,
      {
        dryRun: options.dryRun,
        activeOnly: options.activeOnly,
        batchSize: options.batchSize,
      },
      ({ batchNumber, batchCount, skipped, updatedFromFalse, createdPreference }) => {
        console.info(
          `[Batch ${batchNumber}] scanned=${batchCount} | skipped(true)=${skipped} | updated(false->true)=${updatedFromFalse} | created(missing->true)=${createdPreference}`
        );
      }
    );

    logger.info("enableAutoInvest script completed", { meta: summary });

    console.info("--------------------------------------------------");
    console.info("Summary:");
    console.info(`  Batches processed      : ${summary.batchesProcessed}`);
    console.info(`  Total users scanned    : ${summary.totalScanned}`);
    console.info(`  Skipped (already true) : ${summary.skippedAlreadyTrue}`);
    console.info(
      `  ${summary.dryRun ? "Would update" : "Updated"} (false -> true): ${summary.updatedFromFalse}`
    );
    console.info(
      `  ${summary.dryRun ? "Would create" : "Created"} (missing -> true): ${summary.createdPreference}`
    );
    console.info(`  Duration               : ${summary.durationMs}ms`);
    console.info("==================================================");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error("enableAutoInvest script failed", { error: message });
    console.error(`❌ Script failed: ${message}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  void main();
}
