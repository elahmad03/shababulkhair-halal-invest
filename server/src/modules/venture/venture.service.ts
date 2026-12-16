/**
 * venture.service.ts
 *
 * Manages business ventures within an investment cycle.
 *
 * Key rules enforced here:
 *  - Ventures can only be created/modified on ACTIVE cycles
 *  - Total allocated amount across all ventures must not exceed
 *    the total capital raised by the cycle
 *  - Recording profit updates the parent cycle total atomically
 *  - Profit can be updated multiple times (as installments arrive)
 *    but a venture cannot be deleted once it has recorded profit
 */

import { CycleStatus, DistributionStatus } from "@prisma/client";
import { prisma } from "../../config/prisma";
import cloudinary from "../../config/cloudinary";
import { signCloudinaryAssetUrl, validateCloudinaryAssetUrl } from "../../utils/cloudinaryUrl";
import { ForbiddenError, NotFoundError, BadRequestError } from "../../utils/errors";
import type { CreateVentureInput, UpdateVentureInput } from "./venture.validators";

// ── Helpers ───────────────────────────────────────────────────────────────────

const toKobo = (naira: number): bigint => BigInt(Math.round(naira * 100));

function serializeBigInts<T>(obj: T): T {
  return JSON.parse(
    JSON.stringify(obj, (_k, v) => (typeof v === "bigint" ? v.toString() : v))
  );
}

// =============================================================================
// VENTURE SERVICE
// =============================================================================

export default class VentureService {
  /**
   * Profit can be recorded or edited while the cycle is ACTIVE or CLOSING,
   * provided profit distribution has not already been finalized.
   */
  private static assertProfitEditable(cycle: {
    status: CycleStatus;
    profitDistributionStatus: DistributionStatus;
  }) {
    if (
      cycle.status !== CycleStatus.ACTIVE &&
      cycle.status !== CycleStatus.CLOSING
    ) {
      throw new BadRequestError(
        `Profit can only be recorded on ventures in ACTIVE or CLOSING cycles — current status is "${cycle.status}".`
      );
    }

    if (cycle.profitDistributionStatus === DistributionStatus.COMPLETED) {
      throw new BadRequestError(
        "Cannot modify profit after profit distribution has been completed for this cycle."
      );
    }
  }

  // ── CREATE ────────────────────────────────────────────────────────────────

  /**
   * Register a new business venture within an ACTIVE cycle.
   *
   * Security:
   *  - Cycle must be ACTIVE (not PENDING, OPEN, or COMPLETED)
   *  - managedById must be a real user (FK enforced by DB, verified here for clear error)
   *  - Total allocated across all ventures must not exceed cycle's total raised capital
   *    This prevents the committee from allocating more than they actually collected
   */
  static async createVenture(input: CreateVentureInput) {
    const allocatedKobo   = toKobo(input.allocatedAmountNaira);
    const expectedKobo    = toKobo(input.expectedProfitNaira);

    return await prisma.$transaction(async (tx) => {
      // ── 1. Cycle guard ────────────────────────────────────────────────────
      const cycle = await tx.investmentCycle.findUnique({
        where:   { id: input.cycleId },
        include: {
          investments:     { select: { amountInvestedKobo: true } },
          businessVentures: { select: { allocatedAmountKobo: true } },
        },
      });

      if (!cycle) throw new NotFoundError("Cycle not found");

      if (cycle.status !== CycleStatus.ACTIVE) {
        throw new BadRequestError(
          `Ventures can only be added to ACTIVE cycles — current status is "${cycle.status}".`
        );
      }

      // ── 2. Manager must exist ─────────────────────────────────────────────
      const manager = await tx.user.findUnique({
        where:  { id: input.managedById },
        select: { id: true, status: true },
      });

      if (!manager) throw new NotFoundError("Assigned manager not found");
      if (manager.status !== "ACTIVE") {
        throw new BadRequestError("Assigned manager account is not active");
      }

      // ── 3. Over-allocation guard ──────────────────────────────────────────
      // Total capital raised = sum of all member investments in this cycle
      const totalRaisedKobo = cycle.investments.reduce(
        (sum, inv) => sum + inv.amountInvestedKobo,
        0n
      );

      // Total already allocated to existing ventures
      const alreadyAllocatedKobo = cycle.businessVentures.reduce(
        (sum, v) => sum + v.allocatedAmountKobo,
        0n
      );

      const remainingKobo = totalRaisedKobo - alreadyAllocatedKobo;

      if (allocatedKobo > remainingKobo) {
        throw new BadRequestError(
          `Allocation exceeds available capital. ` +
          `Available: ₦${(Number(remainingKobo) / 100).toLocaleString()}, ` +
          `Requested: ₦${(Number(allocatedKobo) / 100).toLocaleString()}`
        );
      }

      // ── 4. Create ─────────────────────────────────────────────────────────
      const venture = await tx.businessVenture.create({
        data: {
          cycleId:             input.cycleId,
          managedById:         input.managedById,
          companyName:         input.companyName,
          businessDescription: input.businessDescription,
          allocatedAmountKobo: allocatedKobo,
          expectedProfitKobo:  expectedKobo,
          profitRealizedKobo:  0n,
        },
        include: {
          managedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          cycle:     { select: { id: true, cycleName: true, status: true } },
        },
      });

      return serializeBigInts(venture);
    });
  }

  // ── UPDATE METADATA ───────────────────────────────────────────────────────

  /**
   * Update non-financial fields on a venture (name, manager, expected profit).
   * Allocated amount is intentionally NOT updatable here — it affects the
   * over-allocation guard and would need a full re-check.
   * Cycle must still be ACTIVE.
   */
  static async updateVenture(ventureId: string, input: UpdateVentureInput) {
    return await prisma.$transaction(async (tx) => {
      const venture = await tx.businessVenture.findUnique({
        where:   { id: ventureId },
        include: { cycle: { select: { status: true } } },
      });

      if (!venture) throw new NotFoundError("Venture not found");

      if (venture.cycle.status !== CycleStatus.ACTIVE) {
        throw new BadRequestError(
          `Cannot update a venture in a "${venture.cycle.status}" cycle.`
        );
      }

      // Validate new manager if provided
      if (input.managedById) {
        const manager = await tx.user.findUnique({
          where:  { id: input.managedById },
          select: { id: true, status: true },
        });
        if (!manager) throw new NotFoundError("New manager not found");
        if (manager.status !== "ACTIVE") throw new BadRequestError("New manager account is not active");
      }

      const updated = await tx.businessVenture.update({
        where: { id: ventureId },
        data: {
          ...(input.companyName         && { companyName: input.companyName }),
          ...(input.businessDescription !== undefined && { businessDescription: input.businessDescription }),
          ...(input.expectedProfitNaira !== undefined && {
            expectedProfitKobo: toKobo(input.expectedProfitNaira),
          }),
          ...(input.managedById        && { managedById: input.managedById }),
        },
        include: {
          managedBy: { select: { id: true, firstName: true, lastName: true } },
          cycle:     { select: { id: true, cycleName: true } },
        },
      });

      return serializeBigInts(updated);
    });
  }

  // ── RECORD PROFIT ─────────────────────────────────────────────────────────

  /**
   * Record (or update) the realized profit for a venture.
   *
   * This is the key operation that feeds into completeCycle().
   * Every time this is called, it:
   *  1. Sets the venture's profitRealizedKobo to the new value
   *  2. Recalculates the cycle's totalProfitRealizedKobo from scratch
   *     (summing all ventures) — avoids drift from incremental updates
   *
   * Can be called multiple times as profit arrives in installments.
   * The cycle total is always the source of truth.
   */
  static async recordProfit(ventureId: string, profitRealizedNaira: number) {
    const profitKobo = toKobo(profitRealizedNaira);

    return await prisma.$transaction(async (tx) => {
      const venture = await tx.businessVenture.findUnique({
        where:   { id: ventureId },
        include: {
          cycle: {
            select: {
              id: true,
              status: true,
              profitDistributionStatus: true,
              cycleName: true,
            },
          },
        },
      });

      if (!venture) throw new NotFoundError("Venture not found");

      this.assertProfitEditable(venture.cycle);

      // ── 1. Update this venture's realized profit ───────────────────────
      const updatedVenture = await tx.businessVenture.update({
        where: { id: ventureId },
        data:  { profitRealizedKobo: profitKobo },
      });

      // ── 2. Recalculate cycle total from ALL ventures (prevents drift) ──
      const allVentures = await tx.businessVenture.findMany({
        where:  { cycleId: venture.cycleId },
        select: { profitRealizedKobo: true },
      });

      const newCycleTotal = allVentures.reduce(
        (sum, v) => sum + v.profitRealizedKobo,
        0n
      );

      await tx.investmentCycle.update({
        where: { id: venture.cycleId },
        data:  { totalProfitRealizedKobo: newCycleTotal },
      });

      return serializeBigInts({
        venture: {
          id:                  updatedVenture.id,
          companyName:         updatedVenture.companyName,
          allocatedAmountKobo: updatedVenture.allocatedAmountKobo,
          expectedProfitKobo:  updatedVenture.expectedProfitKobo,
          profitRealizedKobo:  updatedVenture.profitRealizedKobo,
        },
        cycle: {
          id:                     venture.cycleId,
          cycleName:              venture.cycle.cycleName,
          totalProfitRealizedKobo: newCycleTotal,
        },
      });
    });
  }

  // ── DELETE ────────────────────────────────────────────────────────────────

  /**
   * Delete a venture — only allowed if:
   *  - Cycle is still ACTIVE
   *  - No profit has been recorded yet (profitRealizedKobo === 0)
   *
   * Deleting a venture with recorded profit would silently reduce the
   * cycle's totalProfitRealizedKobo, which could cheat investors.
   */
  static async deleteVenture(ventureId: string) {
    return await prisma.$transaction(async (tx) => {
      const venture = await tx.businessVenture.findUnique({
        where:   { id: ventureId },
        include: { cycle: { select: { status: true, id: true } } },
      });

      if (!venture) throw new NotFoundError("Venture not found");

      if (venture.cycle.status !== CycleStatus.ACTIVE) {
        throw new BadRequestError(
          `Cannot delete a venture in a "${venture.cycle.status}" cycle.`
        );
      }

      if (venture.profitRealizedKobo > 0n) {
        throw new BadRequestError(
          "Cannot delete a venture that has recorded profit. " +
          "Set profit to 0 first if this was entered in error."
        );
      }

      await tx.businessVenture.delete({ where: { id: ventureId } });

      return { deleted: true, ventureId };
    });
  }

  // ── QUERIES ───────────────────────────────────────────────────────────────

  /** All ventures for a given cycle */
  static async getVenturesByCycle(cycleId: string) {
    const cycle = await prisma.investmentCycle.findUnique({
      where:  { id: cycleId },
      select: {
        id: true,
        investments: { select: { amountInvestedKobo: true } },
      },
    });

    if (!cycle) throw new NotFoundError("Cycle not found");

    const ventures = await prisma.businessVenture.findMany({
      where:   { cycleId },
      orderBy: { companyName: "asc" },
      include: {
        managedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        agreementUploadedBy: { select: { id: true, firstName: true, lastName: true } },
        cycle: { select: { id: true, cycleName: true, status: true } },
      },
    });

    // Compute summary stats for the response
    const totalRaisedKobo    = cycle.investments.reduce((s, inv) => s + inv.amountInvestedKobo, 0n);
    const totalAllocatedKobo = ventures.reduce((s, v) => s + v.allocatedAmountKobo, 0n);
    const availableCapitalKobo =
      totalRaisedKobo > totalAllocatedKobo ? totalRaisedKobo - totalAllocatedKobo : 0n;
    const totalExpectedKobo  = ventures.reduce((s, v) => s + v.expectedProfitKobo,  0n);
    const totalRealizedKobo  = ventures.reduce((s, v) => s + v.profitRealizedKobo,  0n);

    const signedVentures = ventures.map((v) => ({
      ...v,
      agreementReceiptUrl: signCloudinaryAssetUrl(v.agreementReceiptUrl),
    }));

    return serializeBigInts({
      ventures: signedVentures,
      summary: {
        count:               ventures.length,
        totalRaisedKobo,
        totalAllocatedKobo,
        availableCapitalKobo,
        totalExpectedKobo,
        totalRealizedKobo,
      },
    });
  }

  /** Single venture detail */
  static async getVentureById(ventureId: string) {
    const venture = await prisma.businessVenture.findUnique({
      where:   { id: ventureId },
      include: {
        managedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        agreementUploadedBy: { select: { id: true, firstName: true, lastName: true } },
        cycle: {
          select: {
            id: true, cycleName: true, status: true,
            totalProfitRealizedKobo: true,
          },
        },
      },
    });

    if (!venture) throw new NotFoundError("Venture not found");

    return serializeBigInts({
      ...venture,
      agreementReceiptUrl: signCloudinaryAssetUrl(venture.agreementReceiptUrl),
    });
  }

  /** List all ventures across platform */
  static async listVentures(page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [ventures, total] = await Promise.all([
      prisma.businessVenture.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          managedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          agreementUploadedBy: { select: { id: true, firstName: true, lastName: true } },
          cycle: { select: { id: true, cycleName: true, status: true } },
        },
      }),
      prisma.businessVenture.count(),
    ]);

    const totalAllocatedKobo = ventures.reduce((s, v) => s + v.allocatedAmountKobo, 0n);
    const totalExpectedKobo = ventures.reduce((s, v) => s + v.expectedProfitKobo, 0n);
    const totalRealizedKobo = ventures.reduce((s, v) => s + v.profitRealizedKobo, 0n);

    const signedVentures = ventures.map((v) => ({
      ...v,
      agreementReceiptUrl: signCloudinaryAssetUrl(v.agreementReceiptUrl),
    }));

    return serializeBigInts({
      data: signedVentures,
      summary: {
        count: total,
        totalAllocatedKobo,
        totalExpectedKobo,
        totalRealizedKobo,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }

  /** List investors for a venture (via its cycle's investments) */
  static async getVentureInvestors(ventureId: string, page = 1, limit = 20) {
    const venture = await prisma.businessVenture.findUnique({
      where: { id: ventureId },
      select: { id: true, cycleId: true },
    });

    if (!venture) throw new NotFoundError("Venture not found");

    const skip = (page - 1) * limit;

    const [investments, total, aggregate] = await Promise.all([
      prisma.shareholderInvestment.findMany({
        where: { cycleId: venture.cycleId },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true, phoneNumber: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.shareholderInvestment.count({ where: { cycleId: venture.cycleId } }),
      prisma.shareholderInvestment.aggregate({
        where: { cycleId: venture.cycleId },
        _sum: { amountInvestedKobo: true, sharesAllocated: true },
      }),
    ]);

    return serializeBigInts({
      ventureId,
      cycleId: venture.cycleId,
      investors: investments,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalInvestedKobo: aggregate._sum.amountInvestedKobo ?? 0n,
      totalSharesAllocated: aggregate._sum.sharesAllocated ?? 0n,
    });
  }

  // ── AGREEMENT RECEIPT ─────────────────────────────────────────────────────

  /** Admin only: generate signed Cloudinary upload parameters for venture receipt */
  static async getReceiptUploadSignature(ventureId: string) {
    const venture = await prisma.businessVenture.findUnique({
      where: { id: ventureId },
      select: { id: true },
    });
    if (!venture) throw new NotFoundError("Venture not found");

    const timestamp = Math.round(Date.now() / 1000);
    const folder = `ventures/${ventureId}/receipt`;

    const paramsToSign = {
      timestamp,
      folder,
      type: "authenticated",
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      cloudinary.config().api_secret as string
    );

    return {
      signature,
      timestamp,
      folder,
      allowed_formats: ["jpg", "jpeg", "png", "webp", "pdf"],
      type: "authenticated" as const,
      cloud_name: cloudinary.config().cloud_name,
      api_key: cloudinary.config().api_key,
    };
  }

  /** Admin only: upload or replace agreement receipt */
  static async uploadAgreementReceipt(ventureId: string, adminId: string, receiptUrl: string) {
    const venture = await prisma.businessVenture.findUnique({ where: { id: ventureId } });
    if (!venture) throw new NotFoundError("Venture not found");

    if (!validateCloudinaryAssetUrl(receiptUrl, `ventures/${ventureId}/receipt/`)) {
      throw new BadRequestError("Invalid agreement receipt upload URL");
    }

    const updated = await prisma.businessVenture.update({
      where: { id: ventureId },
      data: {
        agreementReceiptUrl: receiptUrl,
        agreementUploadedById: adminId,
        agreementUploadedAt: new Date(),
      },
      include: {
        agreementUploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return serializeBigInts({
      ...updated,
      agreementReceiptUrl: signCloudinaryAssetUrl(updated.agreementReceiptUrl),
    });
  }

  /** Any authenticated user: view agreement receipt */
  static async getAgreementReceipt(ventureId: string) {
    const venture = await prisma.businessVenture.findUnique({
      where: { id: ventureId },
      select: {
        id: true,
        companyName: true,
        agreementReceiptUrl: true,
        agreementUploadedAt: true,
        agreementUploadedById: true,
        agreementUploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!venture) throw new NotFoundError("Venture not found");

    return serializeBigInts({
      ...venture,
      agreementReceiptUrl: signCloudinaryAssetUrl(venture.agreementReceiptUrl),
    });
  }

  // ── VENTURE PROFIT ENTRIES (COMMITTEE STRICT / ADMIN) ──────────────────────

  /**
   * Create a VentureProfitEntry.
   * If role is COMMITTEE, recordedById MUST be req.user.userId.
   */
  static async createProfitEntry(
    ventureId: string,
    userId: string,
    userRole: string,
    input: { amountNaira?: number; amountKobo?: number; note?: string }
  ) {
    const amountKobo = input.amountKobo !== undefined
      ? BigInt(input.amountKobo)
      : toKobo(input.amountNaira ?? 0);

    if (amountKobo <= 0n) throw new BadRequestError("Amount must be greater than zero");

    return await prisma.$transaction(async (tx) => {
      const venture = await tx.businessVenture.findUnique({
        where: { id: ventureId },
        include: {
          cycle: {
            select: {
              id: true,
              status: true,
              profitDistributionStatus: true,
            },
          },
        },
      });

      if (!venture) throw new NotFoundError("Venture not found");

      this.assertProfitEditable(venture.cycle);

      const entry = await tx.ventureProfitEntry.create({
        data: {
          ventureId,
          recordedById: userId,
          amountKobo,
          note: input.note || null,
        },
        include: {
          recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
        },
      });

      // Update venture profitRealizedKobo and cycle total
      const updatedVenture = await tx.businessVenture.update({
        where: { id: ventureId },
        data: { profitRealizedKobo: { increment: amountKobo } },
      });

      const allVentures = await tx.businessVenture.findMany({
        where: { cycleId: venture.cycleId },
        select: { profitRealizedKobo: true },
      });

      const newCycleTotal = allVentures.reduce((s, v) => s + v.profitRealizedKobo, 0n);

      await tx.investmentCycle.update({
        where: { id: venture.cycleId },
        data: { totalProfitRealizedKobo: newCycleTotal },
      });

      return serializeBigInts({
        entry,
        ventureProfitRealizedKobo: updatedVenture.profitRealizedKobo,
        cycleTotalProfitRealizedKobo: newCycleTotal,
      });
    });
  }

  /**
   * Edit a VentureProfitEntry.
   * If role is COMMITTEE, verify entry.recordedById === userId.
   */
  static async updateProfitEntry(
    entryId: string,
    userId: string,
    userRole: string,
    input: { amountNaira?: number; amountKobo?: number; note?: string }
  ) {
    return await prisma.$transaction(async (tx) => {
      const entry = await tx.ventureProfitEntry.findUnique({
        where: { id: entryId },
        include: {
          venture: {
            include: {
              cycle: {
                select: {
                  id: true,
                  status: true,
                  profitDistributionStatus: true,
                },
              },
            },
          },
        },
      });

      if (!entry) throw new NotFoundError("Profit entry not found");

      if (userRole === "COMMITTEE" && entry.recordedById !== userId) {
        throw new ForbiddenError("You can only edit your own profit entries");
      }

      this.assertProfitEditable(entry.venture.cycle);

      let diffKobo = 0n;
      let newAmountKobo = entry.amountKobo;

      if (input.amountNaira !== undefined || input.amountKobo !== undefined) {
        newAmountKobo = input.amountKobo !== undefined
          ? BigInt(input.amountKobo)
          : toKobo(input.amountNaira ?? 0);

        if (newAmountKobo <= 0n) throw new BadRequestError("Amount must be greater than zero");
        diffKobo = newAmountKobo - entry.amountKobo;
      }

      const updatedEntry = await tx.ventureProfitEntry.update({
        where: { id: entryId },
        data: {
          amountKobo: newAmountKobo,
          ...(input.note !== undefined && { note: input.note }),
        },
        include: {
          recordedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      if (diffKobo !== 0n) {
        await tx.businessVenture.update({
          where: { id: entry.ventureId },
          data: { profitRealizedKobo: { increment: diffKobo } },
        });

        const allVentures = await tx.businessVenture.findMany({
          where: { cycleId: entry.venture.cycleId },
          select: { profitRealizedKobo: true },
        });

        const newCycleTotal = allVentures.reduce((s, v) => s + v.profitRealizedKobo, 0n);

        await tx.investmentCycle.update({
          where: { id: entry.venture.cycleId },
          data: { totalProfitRealizedKobo: newCycleTotal },
        });
      }

      return serializeBigInts(updatedEntry);
    });
  }

  /**
   * Read profit entries:
   * If role is COMMITTEE, returns only entries recorded by that user.
   * If role is ADMIN, returns all entries for the venture.
   */
  static async getProfitEntries(ventureId: string, userId: string, userRole: string) {
    const venture = await prisma.businessVenture.findUnique({ where: { id: ventureId } });
    if (!venture) throw new NotFoundError("Venture not found");

    const whereCondition: any = { ventureId };
    if (userRole === "COMMITTEE") {
      whereCondition.recordedById = userId;
    }

    const entries = await prisma.ventureProfitEntry.findMany({
      where: whereCondition,
      orderBy: { createdAt: "desc" },
      include: {
        recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
      },
    });

    return serializeBigInts(entries);
  }
}