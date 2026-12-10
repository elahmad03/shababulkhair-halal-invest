/**
 * autoInvest.worker.ts
 *
 * Processes the "autoInvest" BullMQ queue.
 *
 * Triggered when: an InvestmentCycle transitions from OPEN_FOR_INVESTMENT to ACTIVE.
 *
 * For every ACTIVE, KYC-verified user whose preferences.autoReinvest === true:
 *   1. Read their available wallet balance (`balanceKobo`)
 *   2. Invest 100% of `balanceKobo` (no leftovers) whenever their resulting
 *      total shares in this cycle > 0 (either they already hold shares in the
 *      cycle or `balanceKobo >= pricePerShareKobo`)
 *   3. Use a stable per-cycle+user idempotency key so retries never double-invest
 *
 * Security guarantees:
 *   - Idempotency key = `auto-invest:{cycleId}:{userId}` — unique per cycle+user
 *   - autoInvestForUser runs inside a Serializable DB transaction — no race conditions
 *   - Validates cycle status === ACTIVE before deducting
 *   - Per-user errors are caught and logged; one user failing never stops others
 *   - Worker concurrency = 1 to prevent overlapping runs
 */

import { Worker, Job } from "bullmq";
import { KycStatus } from "@prisma/client";
import CycleService from "../../modules/cycles/cycle.service";
import { prisma } from "../../config/prisma";
import { bullmqRedis } from "../../config/redis";

interface AutoInvestJobData {
  cycleId: string;
}

async function createAutoInvestNotification(
  userId: string,
  title: string,
  message: string,
  link: string,
  deduplicate = false
) {
  try {
    if (deduplicate) {
      const existing = await prisma.notification.findFirst({
        where: { userId, title, link },
        select: { id: true },
      });
      if (existing) return;
    }

    await prisma.notification.create({
      data: { userId, title, message, link },
    });
  } catch (err) {
    console.error(`[AutoInvest] Failed to create notification for user ${userId}:`, err);
  }
}

export const autoInvestWorker = new Worker<AutoInvestJobData>(
  "autoInvest",
  async (job: Job<AutoInvestJobData>) => {
    const { cycleId } = job.data;

    // Verify cycle is ACTIVE before doing any per-user work
    const cycle = await prisma.investmentCycle.findUnique({
      where: { id: cycleId },
      select: { id: true, pricePerShareKobo: true, status: true, cycleName: true },
    });

    if (!cycle) {
      console.warn(`[AutoInvest] Cycle ${cycleId} not found — skipping job`);
      return { processed: 0, skipped: 0, errors: 0 };
    }

    if (cycle.status !== "ACTIVE") {
      console.warn(
        `[AutoInvest] Cycle ${cycleId} is not ACTIVE (status: ${cycle.status}) — skipping`
      );
      return { processed: 0, skipped: 0, errors: 0 };
    }

    if (cycle.pricePerShareKobo <= 0n) {
      console.error(`[AutoInvest] Cycle ${cycleId} has invalid pricePerShareKobo — aborting`);
      return { processed: 0, skipped: 0, errors: 0 };
    }

    // Fetch all active, KYC-verified users who have opted in and have a positive wallet balance
    const users = await prisma.user.findMany({
      where: {
        status: "ACTIVE",
        preferences: { autoReinvest: true },
        wallet: { is: { balanceKobo: { gt: 0n } } },
        kycProfiles: {
          some: {
            isActive: true,
            kycStatus: KycStatus.VERIFIED,
          },
        },
      },
      select: { id: true },
    });

    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (const user of users) {
      try {
        const idempotencyKey = `auto-invest:${cycleId}:${user.id}`;
        const result = await CycleService.autoInvestForUser(
          user.id,
          cycleId,
          idempotencyKey
        );

        if (result.status === "SKIPPED") {
          skipped++;
          if (result.reason === "BELOW_ONE_SHARE") {
            await createAutoInvestNotification(
              user.id,
              "Auto-Invest Skipped",
              `Auto-invest could not complete for ${cycle.cycleName} because your wallet balance is below the price of 1 share.`,
              `/user/cycles/${cycleId}`,
              true
            );
          }
          continue;
        }

        processed++;
        if (!result.alreadyProcessed) {
          const investedNaira = (Number(result.amountInvestedKobo) / 100).toLocaleString("en-NG", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
          await createAutoInvestNotification(
            user.id,
            "Auto-Invest Successful",
            `₦${investedNaira} from your wallet has been auto-invested into ${cycle.cycleName} (${result.totalShares} total share(s)).`,
            `/user/cycles/${cycleId}`
          );
        }

        console.info(
          `[AutoInvest] ✅ Invested ${result.amountInvestedKobo} kobo (${result.totalShares} total share(s)) for user ${user.id} in cycle ${cycle.cycleName}`
        );
      } catch (err) {
        // Per-user error — log and continue; never abort the whole job
        errors++;
        console.error(
          `[AutoInvest] ❌ Failed for user ${user.id} in cycle ${cycleId}:`,
          err instanceof Error ? err.message : err
        );
      }
    }

    console.info(
      `[AutoInvest] Job ${job.id} done — processed: ${processed}, skipped: ${skipped}, errors: ${errors}`
    );

    return { processed, skipped, errors };
  },
  {
    connection: bullmqRedis,
    // One concurrent job at a time — prevents two runs from racing on the same cycle
    concurrency: 1,
  }
);

autoInvestWorker.on("failed", (job, err) => {
  console.error(`[AutoInvest] Job ${job?.id} permanently failed:`, err.message);
});