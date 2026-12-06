import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { adjustmentsSchema } from "@/lib/core/scenarios/adjustments-schema";
import { simulateScenario, type ScenarioAdjustments, type ScenarioBase, type ScenarioResult } from "@/lib/core/scenarios/simulate";
import { toCents } from "@/lib/core/money";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import { getDashboardSummary } from "@/lib/data/repositories/dashboard-repository";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface Actor {
  organizationId: string;
  actorUserId: string;
}

export interface ScenarioBaseView extends ScenarioBase {
  budgetName: string;
}

const baseSchema = z.object({
  budgetName: z.string(),
  incomeCents: z.number(),
  elapsedDays: z.number(),
  totalDays: z.number(),
  remainingDays: z.number(),
  categories: z.array(z.object({ categoryId: z.string(), name: z.string(), budgetedCents: z.number(), spentCents: z.number() })),
});

export interface ScenarioListItem {
  id: string;
  name: string;
  createdAt: Date;
  budgetName: string;
  exceededCount: number;
  projectedBalanceCents: number;
}

export interface ScenarioDetail extends ScenarioListItem {
  adjustments: ScenarioAdjustments;
  /** El escenario tal como se calculó al guardarlo. */
  saved: ScenarioResult;
  /** Los mismos ajustes aplicados al presupuesto activo de hoy (`null` si ya no hay uno). */
  current: ScenarioResult | null;
}

function toListItem(row: { id: string; name: string; createdAt: Date; baseData: Prisma.JsonValue; adjustments: Prisma.JsonValue }) {
  const base = baseSchema.parse(row.baseData);
  const adjustments = adjustmentsSchema.parse(row.adjustments);
  const saved = simulateScenario(base, adjustments);
  return {
    item: {
      id: row.id,
      name: row.name,
      createdAt: row.createdAt,
      budgetName: base.budgetName,
      exceededCount: saved.categories.filter((c) => c.scenario.status === "EXCEEDED").length,
      projectedBalanceCents: saved.totals.scenario.projectedBalanceCents,
    },
    adjustments,
    saved,
  };
}

export const scenarioRepository = {
  /** Foto del presupuesto activo en céntimos, o `null` si hoy no hay presupuesto vigente. */
  async currentBase(tx: TransactionClient, organizationId: string): Promise<ScenarioBaseView | null> {
    const summary = await getDashboardSummary(tx, organizationId);
    if (!summary.budget) return null;
    return {
      budgetName: summary.budget.name,
      incomeCents: toCents(summary.totalIncome),
      elapsedDays: summary.elapsedDays,
      totalDays: summary.totalDays,
      remainingDays: summary.remainingDays,
      categories: summary.categories.map((c) => ({
        categoryId: c.categoryId,
        name: c.categoryName,
        budgetedCents: toCents(c.budgeted),
        spentCents: toCents(c.spent),
      })),
    };
  },

  async list(tx: TransactionClient, organizationId: string): Promise<ScenarioListItem[]> {
    const rows = await tx.scenario.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" } });
    return rows.map((row) => toListItem(row).item);
  },

  async get(tx: TransactionClient, organizationId: string, id: string): Promise<ScenarioDetail> {
    const row = await tx.scenario.findFirst({ where: { id, organizationId } });
    if (!row) throw new RecordNotFoundError("el escenario");
    const { item, adjustments, saved } = toListItem(row);
    const base = await scenarioRepository.currentBase(tx, organizationId);
    return { ...item, adjustments, saved, current: base ? simulateScenario(base, adjustments) : null };
  },

  async create(tx: TransactionClient, input: Actor & { name: string; adjustments: ScenarioAdjustments }) {
    const name = input.name.trim();
    if (name === "") throw new BusinessRuleError("Ponle un nombre al escenario.");
    const base = await scenarioRepository.currentBase(tx, input.organizationId);
    if (!base) throw new BusinessRuleError("Necesitas un presupuesto vigente para simular un escenario.");
    const known = new Set(base.categories.map((c) => c.categoryId));
    const adjustments = adjustmentsSchema.parse({
      incomeDeltaCents: input.adjustments.incomeDeltaCents,
      categories: Object.fromEntries(Object.entries(input.adjustments.categories).filter(([id]) => known.has(id))),
    });
    const result = simulateScenario(base, adjustments);
    const scenario = await tx.scenario.create({
      data: {
        organizationId: input.organizationId,
        name,
        baseData: base as unknown as Prisma.InputJsonValue,
        adjustments: adjustments as unknown as Prisma.InputJsonValue,
        resultSummary: result.totals as unknown as Prisma.InputJsonValue,
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "SCENARIO_CREATED",
      entityType: "Scenario",
      entityId: scenario.id,
      after: { name, adjustments },
    });
    return scenario;
  },

  async delete(tx: TransactionClient, input: Actor & { id: string }) {
    const scenario = await tx.scenario.findFirst({ where: { id: input.id, organizationId: input.organizationId } });
    if (!scenario) throw new RecordNotFoundError("el escenario");
    await tx.scenario.delete({ where: { id: scenario.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "SCENARIO_DELETED",
      entityType: "Scenario",
      entityId: scenario.id,
      before: { name: scenario.name, adjustments: scenario.adjustments },
    });
  },
};
