import type { FinancialGoal, GoalContribution, GoalPriority } from "@prisma/client";
import { computeGoalProgress, type GoalProgress } from "@/lib/core/goals/goal-progress";
import { fromCents, toCents } from "@/lib/core/money";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface Actor {
  organizationId: string;
  actorUserId: string;
}

interface GoalFields {
  name: string;
  /** En dólares. */
  targetAmount: number;
  targetDate: Date | null;
  priority: GoalPriority;
}

export interface CreateGoalInput extends Actor, GoalFields {
  /** Lo ya ahorrado al crear la meta (queda como primer aporte). */
  initialAmount: number;
}

export interface UpdateGoalInput extends Actor, GoalFields {
  id: string;
}

export interface AddContributionInput extends Actor {
  goalId: string;
  /** En dólares; positivo = aporte, negativo = retiro. */
  amount: number;
  date: Date;
  note: string | null;
}

export interface RefInput extends Actor {
  id: string;
}

/** Ventana que usa el motor para el ritmo (90 días); un poco más por seguridad. */
const PACE_LOOKBACK_MS = 100 * 86_400_000;

/** Meta lista para la UI: montos en dólares (`number`, nunca `Decimal`) y progreso calculado. */
export interface GoalView {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: Date | null;
  priority: GoalPriority;
  progress: GoalProgress;
}

export interface ContributionView {
  id: string;
  amount: number;
  date: Date;
  note: string | null;
}

function snapshot(goal: FinancialGoal) {
  return {
    name: goal.name,
    targetAmount: goal.targetAmount.toString(),
    currentAmount: goal.currentAmount.toString(),
    targetDate: goal.targetDate?.toISOString() ?? null,
    priority: goal.priority,
  };
}

function toView(
  goal: FinancialGoal,
  contributions: Pick<GoalContribution, "amount" | "date" | "isOpening">[],
  today: Date,
): GoalView {
  return {
    id: goal.id,
    name: goal.name,
    targetAmount: Number(goal.targetAmount),
    currentAmount: Number(goal.currentAmount),
    targetDate: goal.targetDate,
    priority: goal.priority,
    progress: computeGoalProgress({
      targetCents: toCents(goal.targetAmount.toString()),
      currentCents: toCents(goal.currentAmount.toString()),
      targetDate: goal.targetDate,
      today,
      startDate: goal.createdAt,
      contributions: contributions.map((c) => ({
        date: c.date,
        amountCents: toCents(c.amount.toString()),
        isOpening: c.isOpening,
      })),
    }),
  };
}

async function findOwned(tx: TransactionClient, organizationId: string, id: string) {
  const goal = await tx.financialGoal.findFirst({ where: { id, organizationId } });
  if (!goal) throw new RecordNotFoundError("la meta");
  return goal;
}

function assertPositiveTarget(amount: number) {
  if (!(amount > 0)) throw new BusinessRuleError("El monto objetivo debe ser mayor que cero.");
}

const PRIORITY_ORDER: Record<GoalPriority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

export const goalRepository = {
  /** Metas de la organización, por prioridad y luego por fecha meta (las sin fecha al final). */
  async list(tx: TransactionClient, organizationId: string, today: Date): Promise<GoalView[]> {
    const goals = await tx.financialGoal.findMany({ where: { organizationId }, orderBy: { createdAt: "asc" } });
    if (goals.length === 0) return [];
    const recent = await tx.goalContribution.findMany({
      where: { organizationId, goalId: { in: goals.map((g) => g.id) }, date: { gte: new Date(today.getTime() - PACE_LOOKBACK_MS) } },
      select: { goalId: true, amount: true, date: true, isOpening: true },
    });
    return goals
      .map((goal) => toView(goal, recent.filter((c) => c.goalId === goal.id), today))
      .sort(
        (a, b) =>
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
          (a.targetDate?.getTime() ?? Infinity) - (b.targetDate?.getTime() ?? Infinity),
      );
  },

  async getWithHistory(tx: TransactionClient, organizationId: string, id: string, today: Date) {
    const goal = await findOwned(tx, organizationId, id);
    const contributions = await tx.goalContribution.findMany({
      where: { goalId: goal.id, organizationId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    return {
      ...toView(goal, contributions, today),
      contributions: contributions.map(
        (c): ContributionView => ({ id: c.id, amount: Number(c.amount), date: c.date, note: c.note }),
      ),
    };
  },

  async create(tx: TransactionClient, input: CreateGoalInput) {
    assertPositiveTarget(input.targetAmount);
    if (input.initialAmount < 0) throw new BusinessRuleError("El monto inicial no puede ser negativo.");
    const goal = await tx.financialGoal.create({
      data: {
        organizationId: input.organizationId,
        name: input.name,
        targetAmount: input.targetAmount,
        currentAmount: input.initialAmount,
        targetDate: input.targetDate,
        priority: input.priority,
      },
    });
    if (input.initialAmount > 0) {
      await tx.goalContribution.create({
        data: {
          organizationId: input.organizationId,
          goalId: goal.id,
          amount: input.initialAmount,
          date: goal.createdAt,
          note: "Monto inicial",
          isOpening: true,
          createdById: input.actorUserId,
        },
      });
    }
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "GOAL_CREATED",
      entityType: "FinancialGoal",
      entityId: goal.id,
      after: snapshot(goal),
    });
    return goal;
  },

  async update(tx: TransactionClient, input: UpdateGoalInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    assertPositiveTarget(input.targetAmount);
    const goal = await tx.financialGoal.update({
      where: { id: before.id },
      data: { name: input.name, targetAmount: input.targetAmount, targetDate: input.targetDate, priority: input.priority },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "GOAL_UPDATED",
      entityType: "FinancialGoal",
      entityId: goal.id,
      before: snapshot(before),
      after: snapshot(goal),
    });
    return goal;
  },

  async delete(tx: TransactionClient, input: RefInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    await tx.financialGoal.delete({ where: { id: before.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "GOAL_DELETED",
      entityType: "FinancialGoal",
      entityId: before.id,
      before: snapshot(before),
    });
  },

  async addContribution(tx: TransactionClient, input: AddContributionInput) {
    const goal = await findOwned(tx, input.organizationId, input.goalId);
    const amountCents = toCents(input.amount);
    if (amountCents === 0) throw new BusinessRuleError("El monto del aporte no puede ser cero.");
    const newCurrent = toCents(goal.currentAmount.toString()) + amountCents;
    if (newCurrent < 0) {
      throw new BusinessRuleError(
        `No puedes retirar más de lo ahorrado en "${goal.name}" ($${Number(goal.currentAmount).toFixed(2)}).`,
      );
    }
    const contribution = await tx.goalContribution.create({
      data: {
        organizationId: input.organizationId,
        goalId: goal.id,
        amount: fromCents(amountCents),
        date: input.date,
        note: input.note,
        createdById: input.actorUserId,
      },
    });
    await tx.financialGoal.update({ where: { id: goal.id }, data: { currentAmount: fromCents(newCurrent) } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "GOAL_CONTRIBUTION_ADDED",
      entityType: "GoalContribution",
      entityId: contribution.id,
      after: { goalId: goal.id, amount: contribution.amount.toString(), date: contribution.date.toISOString(), note: contribution.note },
    });
    return contribution;
  },

  async deleteContribution(tx: TransactionClient, input: RefInput) {
    const contribution = await tx.goalContribution.findFirst({
      where: { id: input.id, organizationId: input.organizationId },
      include: { goal: true },
    });
    if (!contribution) throw new RecordNotFoundError("el aporte");
    const newCurrent = toCents(contribution.goal.currentAmount.toString()) - toCents(contribution.amount.toString());
    if (newCurrent < 0) {
      throw new BusinessRuleError(
        "No se puede borrar este aporte: la meta quedaría en negativo por retiros posteriores. Borra primero esos retiros.",
      );
    }
    await tx.goalContribution.delete({ where: { id: contribution.id } });
    await tx.financialGoal.update({ where: { id: contribution.goalId }, data: { currentAmount: fromCents(newCurrent) } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "GOAL_CONTRIBUTION_DELETED",
      entityType: "GoalContribution",
      entityId: contribution.id,
      before: {
        goalId: contribution.goalId,
        amount: contribution.amount.toString(),
        date: contribution.date.toISOString(),
        note: contribution.note,
      },
    });
  },
};
