import type { RecurringFrequency, RecurringOccurrence, RecurringRule } from "@prisma/client";
import { dueOccurrences } from "@/lib/core/recurring/schedule";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { assertAccountOwned, assertCategoryOwned, assertSubcategoryOf } from "@/lib/data/ownership";
import { parseTemplate, type RecurringTemplate } from "@/lib/data/recurring/template";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface Actor {
  organizationId: string;
  actorUserId: string;
}

interface RefInput extends Actor {
  id: string;
}

export type CreateRecurringRuleInput = Actor &
  RecurringTemplate & {
    frequency: RecurringFrequency;
    startDate: Date;
    autoConfirm: boolean;
  };

export interface RecurringRuleView {
  id: string;
  type: "EXPENSE" | "INCOME";
  description: string;
  amount: number;
  accountName: string;
  categoryName: string;
  frequency: RecurringFrequency;
  nextRunDate: Date;
  autoConfirm: boolean;
  isActive: boolean;
}

export interface PendingOccurrenceView {
  id: string;
  ruleId: string;
  type: "EXPENSE" | "INCOME";
  description: string;
  amount: number;
  dueDate: Date;
}

export interface RunDueResult {
  /** Ocurrencias nuevas registradas en esta corrida. */
  generated: number;
  /** De ellas, las convertidas en movimiento (reglas con confirmación automática). */
  confirmed: number;
  /** De ellas, las que esperan confirmación. */
  pending: number;
}

async function validateTemplate(tx: TransactionClient, organizationId: string, value: RecurringTemplate) {
  const { template } = value;
  await assertAccountOwned(tx, organizationId, template.accountId);
  await assertCategoryOwned(tx, organizationId, template.categoryId, value.type);
  if (value.type === "EXPENSE" && value.template.subcategoryId) {
    await assertSubcategoryOf(tx, organizationId, value.template.subcategoryId, template.categoryId);
  }
}

async function findRule(tx: TransactionClient, organizationId: string, id: string) {
  const rule = await tx.recurringRule.findFirst({ where: { id, organizationId } });
  if (!rule) throw new RecordNotFoundError("la regla recurrente");
  return rule;
}

async function findPendingOccurrence(tx: TransactionClient, organizationId: string, id: string) {
  const occurrence = await tx.recurringOccurrence.findFirst({ where: { id, organizationId }, include: { rule: true } });
  if (!occurrence) throw new RecordNotFoundError("el movimiento programado");
  if (occurrence.status !== "PENDING") throw new BusinessRuleError("Este movimiento programado ya fue confirmado u omitido.");
  return occurrence;
}

function ruleSnapshot(rule: RecurringRule) {
  return {
    type: rule.type,
    templateData: rule.templateData,
    frequency: rule.frequency,
    startDate: rule.startDate.toISOString(),
    nextRunDate: rule.nextRunDate.toISOString(),
    autoConfirm: rule.autoConfirm,
    isActive: rule.isActive,
  };
}

/** Crea el gasto/ingreso de una ocurrencia y la marca como confirmada. */
async function materialize(
  tx: TransactionClient,
  rule: RecurringRule,
  occurrence: RecurringOccurrence,
  actorUserId: string,
  amountOverride: number | null,
) {
  const parsed = parseTemplate(rule.type, rule.templateData);
  const common = {
    organizationId: rule.organizationId,
    createdById: actorUserId,
    accountId: parsed.template.accountId,
    categoryId: parsed.template.categoryId,
    amount: amountOverride ?? parsed.template.amount,
    date: occurrence.dueDate,
    description: parsed.template.description,
    recurringRuleId: rule.id,
  };
  if (parsed.type === "EXPENSE") {
    const expense = await expenseRepository.create(tx, {
      ...common,
      subcategoryId: parsed.template.subcategoryId,
      expenseType: "FIXED",
    });
    await tx.recurringOccurrence.update({
      where: { id: occurrence.id },
      data: { status: "CONFIRMED", expenseId: expense.id, resolvedAt: new Date() },
    });
  } else {
    const income = await incomeRepository.create(tx, common);
    await tx.recurringOccurrence.update({
      where: { id: occurrence.id },
      data: { status: "CONFIRMED", incomeId: income.id, resolvedAt: new Date() },
    });
  }
}

export const recurringRepository = {
  async list(tx: TransactionClient, organizationId: string): Promise<RecurringRuleView[]> {
    const rules = await tx.recurringRule.findMany({
      where: { organizationId },
      orderBy: [{ isActive: "desc" }, { nextRunDate: "asc" }],
    });
    if (rules.length === 0) return [];
    const templates = rules.map((rule) => parseTemplate(rule.type, rule.templateData).template);
    const accounts = await tx.account.findMany({
      where: { organizationId, id: { in: templates.map((t) => t.accountId) } },
      select: { id: true, name: true },
    });
    const categories = await tx.category.findMany({
      where: { organizationId, id: { in: templates.map((t) => t.categoryId) } },
      select: { id: true, name: true },
    });
    const name = (list: { id: string; name: string }[], id: string) => list.find((item) => item.id === id)?.name ?? "—";
    return rules.map((rule, index) => ({
      id: rule.id,
      type: rule.type,
      description: templates[index].description,
      amount: templates[index].amount,
      accountName: name(accounts, templates[index].accountId),
      categoryName: name(categories, templates[index].categoryId),
      frequency: rule.frequency,
      nextRunDate: rule.nextRunDate,
      autoConfirm: rule.autoConfirm,
      isActive: rule.isActive,
    }));
  },

  async listPending(tx: TransactionClient, organizationId: string): Promise<PendingOccurrenceView[]> {
    const occurrences = await tx.recurringOccurrence.findMany({
      where: { organizationId, status: "PENDING" },
      include: { rule: true },
      orderBy: { dueDate: "asc" },
    });
    return occurrences.map((occurrence) => {
      const { template } = parseTemplate(occurrence.rule.type, occurrence.rule.templateData);
      return {
        id: occurrence.id,
        ruleId: occurrence.ruleId,
        type: occurrence.rule.type,
        description: template.description,
        amount: template.amount,
        dueDate: occurrence.dueDate,
      };
    });
  },

  async create(tx: TransactionClient, input: CreateRecurringRuleInput) {
    await validateTemplate(tx, input.organizationId, input as RecurringTemplate);
    const rule = await tx.recurringRule.create({
      data: {
        organizationId: input.organizationId,
        createdById: input.actorUserId,
        type: input.type,
        templateData: input.template,
        frequency: input.frequency,
        startDate: input.startDate,
        nextRunDate: input.startDate,
        autoConfirm: input.autoConfirm,
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "RECURRING_RULE_CREATED",
      entityType: "RecurringRule",
      entityId: rule.id,
      after: ruleSnapshot(rule),
    });
    return rule;
  },

  async setActive(tx: TransactionClient, input: RefInput, isActive: boolean) {
    const before = await findRule(tx, input.organizationId, input.id);
    if (before.isActive === isActive) return before;
    const rule = await tx.recurringRule.update({ where: { id: before.id }, data: { isActive } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: isActive ? "RECURRING_RULE_RESUMED" : "RECURRING_RULE_PAUSED",
      entityType: "RecurringRule",
      entityId: rule.id,
      before: ruleSnapshot(before),
      after: ruleSnapshot(rule),
    });
    return rule;
  },

  /** Borra la regla y sus ocurrencias; los movimientos ya generados se conservan. */
  async delete(tx: TransactionClient, input: RefInput) {
    const before = await findRule(tx, input.organizationId, input.id);
    await tx.recurringRule.delete({ where: { id: before.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "RECURRING_RULE_DELETED",
      entityType: "RecurringRule",
      entityId: before.id,
      before: ruleSnapshot(before),
    });
  },

  async confirm(tx: TransactionClient, input: RefInput & { amount: number | null }) {
    const occurrence = await findPendingOccurrence(tx, input.organizationId, input.id);
    if (input.amount !== null && !(input.amount > 0)) throw new BusinessRuleError("El monto debe ser mayor que cero.");
    await materialize(tx, occurrence.rule, occurrence, input.actorUserId, input.amount);
  },

  async skip(tx: TransactionClient, input: RefInput) {
    const occurrence = await findPendingOccurrence(tx, input.organizationId, input.id);
    await tx.recurringOccurrence.update({ where: { id: occurrence.id }, data: { status: "SKIPPED", resolvedAt: new Date() } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "RECURRING_OCCURRENCE_SKIPPED",
      entityType: "RecurringOccurrence",
      entityId: occurrence.id,
      before: { ruleId: occurrence.ruleId, dueDate: occurrence.dueDate.toISOString(), status: "PENDING" },
      after: { status: "SKIPPED" },
    });
  },

  /**
   * Genera las ocurrencias vencidas de las reglas activas. Idempotente: la
   * unicidad (regla, fecha) + `skipDuplicates` hace que una fecha ya generada
   * (por una corrida anterior o concurrente) no produzca otro movimiento.
   */
  async runDue(tx: TransactionClient, organizationId: string, today: Date): Promise<RunDueResult> {
    const rules = await tx.recurringRule.findMany({
      where: { organizationId, isActive: true, nextRunDate: { lte: today } },
    });
    const result: RunDueResult = { generated: 0, confirmed: 0, pending: 0 };

    for (const rule of rules) {
      const { dates, nextRunDate } = dueOccurrences(rule, today);
      for (const dueDate of dates) {
        const { count } = await tx.recurringOccurrence.createMany({
          data: [{ organizationId, ruleId: rule.id, dueDate }],
          skipDuplicates: true,
        });
        if (count === 0) continue;
        result.generated += 1;

        if (!rule.autoConfirm) {
          result.pending += 1;
          continue;
        }
        const occurrence = await tx.recurringOccurrence.findUniqueOrThrow({
          where: { ruleId_dueDate: { ruleId: rule.id, dueDate } },
        });
        try {
          await materialize(tx, rule, occurrence, rule.createdById, null);
          result.confirmed += 1;
        } catch (error) {
          // Una referencia que dejó de ser válida (cuenta archivada, categoría
          // borrada) no debe perder la ocurrencia: queda pendiente para que la
          // persona la resuelva. Estos errores se lanzan antes de tocar la base,
          // así que la transacción sigue sana.
          if (!(error instanceof OwnershipError)) throw error;
          result.pending += 1;
        }
      }
      await tx.recurringRule.update({ where: { id: rule.id }, data: { nextRunDate } });
    }
    return result;
  },
};
