import { getDashboardSummary } from "@/lib/data/repositories/dashboard-repository";
import { computeBudgetAlerts, type CategoryAlert } from "@/lib/data/repositories/insights-repository";
import { notificationRepository } from "@/lib/data/repositories/notification-repository";
import type { TransactionClient } from "@/lib/data/with-org-context";

const ALERT_TYPE_LABEL: Record<CategoryAlert["type"], string> = {
  THRESHOLD: "Alerta de presupuesto",
  PROJECTION: "Proyección de gasto",
  VELOCITY: "Ritmo de gasto",
  IDLE: "Bajo uso del presupuesto",
};

/**
 * Un destinatario de una alerta recién creada/reactivada — misma forma que
 * `NotificationPayload` (`lib/core/notifications/types.ts`) para que el
 * caller pueda pasarla a `NotificationService.send()` tal cual. Se devuelve
 * en vez de enviarse desde aquí: esta función corre dentro de una
 * transacción de Prisma (`withOrgContext`), y llamar a un servicio externo
 * (Resend) mientras una transacción de DB sigue abierta la mantendría
 * bloqueada esperando red — el caller debe enviar *después* de que el
 * `withOrgContext` que envuelve esta llamada haya cerrado.
 */
export interface AlertNotificationTarget {
  userId: string;
  type: CategoryAlert["severity"];
  alertType: CategoryAlert["type"];
  title: string;
  body: string;
}

export interface SyncBudgetAlertsResult {
  /** Alertas nuevas (o reabiertas tras estar resueltas) que generaron una Notification. */
  created: number;
  /** Alertas previamente activas que dejaron de dispararse en esta corrida. */
  resolved: number;
  /** Un elemento por (alerta nueva/reabierta × miembro de la organización). */
  notifications: AlertNotificationTarget[];
}

/**
 * Corre las 4 reglas del motor de alertas (`budget-alert-engine.ts`) contra
 * el presupuesto activo de la organización y persiste el resultado en
 * `BudgetAlert`, con anti-spam vía `dedupeKey` (sección 46, §G del plan): si
 * el "bucket" no cambió desde la última corrida, no se re-notifica. Pensado
 * para correr una vez por organización desde el cron de alertas (Fase 9).
 */
export async function syncBudgetAlerts(tx: TransactionClient, organizationId: string): Promise<SyncBudgetAlertsResult> {
  const summary = await getDashboardSummary(tx, organizationId);
  if (!summary.budget) return { created: 0, resolved: 0, notifications: [] };

  const categoryInfo = new Map(
    summary.categories.map((category) => [
      category.categoryId,
      { allocationId: category.allocationId, categoryName: category.categoryName },
    ]),
  );

  const currentDedupeKeys = new Set<string>();
  const notifications: AlertNotificationTarget[] = [];
  let created = 0;

  for (const alert of computeBudgetAlerts(summary)) {
    const info = categoryInfo.get(alert.categoryId);
    if (!info) continue;

    const dedupeKey = `${info.allocationId}:${alert.dedupeKey}`;
    currentDedupeKeys.add(dedupeKey);

    const existing = await tx.budgetAlert.findUnique({
      where: { organizationId_dedupeKey: { organizationId, dedupeKey } },
    });

    if (existing && existing.status === "ACTIVE") {
      if (existing.message !== alert.message) {
        await tx.budgetAlert.update({ where: { id: existing.id }, data: { message: alert.message } });
      }
      continue;
    }

    const budgetAlert = existing
      ? await tx.budgetAlert.update({
          where: { id: existing.id },
          data: { status: "ACTIVE", severity: alert.severity, message: alert.message, lastNotifiedAt: new Date() },
        })
      : await tx.budgetAlert.create({
          data: {
            organizationId,
            budgetId: summary.budget.id,
            allocationId: info.allocationId,
            type: alert.type,
            severity: alert.severity,
            message: alert.message,
            dedupeKey,
            lastNotifiedAt: new Date(),
          },
        });

    created += 1;

    const members = await tx.membership.findMany({ where: { organizationId }, select: { userId: true } });
    if (members.length > 0) {
      const title = `${info.categoryName}: ${ALERT_TYPE_LABEL[alert.type]}`;
      // In-app respeta la preferencia de cada persona (por defecto, activada).
      // Los canales externos se filtran después, en NotificationService.
      const inAppRecipients = await notificationRepository.recipientsFor(
        tx,
        members.map((member) => member.userId),
        "INAPP",
        alert.type,
      );
      if (inAppRecipients.length > 0) {
        await tx.notification.createMany({
          data: inAppRecipients.map((userId) => ({
            userId,
            budgetAlertId: budgetAlert.id,
            type: alert.severity,
            title,
            body: alert.message,
          })),
        });
      }
      for (const member of members) {
        notifications.push({
          userId: member.userId,
          type: alert.severity,
          alertType: alert.type,
          title,
          body: alert.message,
        });
      }
    }
  }

  const staleAlerts = await tx.budgetAlert.findMany({
    where: { organizationId, budgetId: summary.budget.id, status: "ACTIVE" },
  });
  const toResolve = staleAlerts.filter((alert) => !currentDedupeKeys.has(alert.dedupeKey));
  if (toResolve.length > 0) {
    await tx.budgetAlert.updateMany({
      where: { id: { in: toResolve.map((alert) => alert.id) } },
      data: { status: "RESOLVED" },
    });
  }

  return { created, resolved: toResolve.length, notifications };
}
