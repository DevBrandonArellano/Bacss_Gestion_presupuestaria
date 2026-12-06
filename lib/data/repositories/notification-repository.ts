import type { NotificationChannel } from "@prisma/client";
import { buildPreferenceMatrix, resolvePreference, type PreferenceRow } from "@/lib/core/notifications/preference-matrix";
import { RecordNotFoundError } from "@/lib/data/errors";
import type { TransactionClient } from "@/lib/data/with-org-context";

/**
 * Bandeja y preferencias de notificaciones de UNA persona. RLS de
 * `notifications` deja ver las de todos los miembros de la organización
 * activa, así que cada consulta filtra además por `userId`: nadie ve ni toca
 * las notificaciones de otro miembro.
 */

interface NotificationRef {
  userId: string;
  id: string;
}

async function findOwned(tx: TransactionClient, { userId, id }: NotificationRef) {
  const notification = await tx.notification.findFirst({ where: { id, userId } });
  if (!notification) throw new RecordNotFoundError("la notificación");
  return notification;
}

export const notificationRepository = {
  async listForUser(tx: TransactionClient, userId: string, { archived = false, limit = 100 } = {}) {
    return tx.notification.findMany({
      where: { userId, status: archived ? "ARCHIVED" : { in: ["UNREAD", "READ"] } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  async unreadCount(tx: TransactionClient, userId: string) {
    return tx.notification.count({ where: { userId, status: "UNREAD" } });
  },

  async markRead(tx: TransactionClient, ref: NotificationRef) {
    const notification = await findOwned(tx, ref);
    if (notification.status !== "UNREAD") return notification;
    return tx.notification.update({ where: { id: notification.id }, data: { status: "READ" } });
  },

  async markAllRead(tx: TransactionClient, userId: string) {
    const { count } = await tx.notification.updateMany({ where: { userId, status: "UNREAD" }, data: { status: "READ" } });
    return count;
  },

  async archive(tx: TransactionClient, ref: NotificationRef) {
    const notification = await findOwned(tx, ref);
    return tx.notification.update({ where: { id: notification.id }, data: { status: "ARCHIVED" } });
  },

  async getPreferences(tx: TransactionClient, userId: string) {
    const rows = await tx.notificationPreference.findMany({
      where: { userId },
      select: { channel: true, alertType: true, enabled: true },
    });
    return buildPreferenceMatrix(rows);
  },

  /** Guarda (upsert) las preferencias recibidas; las no enviadas quedan como estaban. */
  async savePreferences(tx: TransactionClient, userId: string, entries: PreferenceRow[]) {
    for (const entry of entries) {
      await tx.notificationPreference.upsert({
        where: { userId_channel_alertType: { userId, channel: entry.channel, alertType: entry.alertType } },
        create: { userId, channel: entry.channel, alertType: entry.alertType, enabled: entry.enabled },
        update: { enabled: entry.enabled },
      });
    }
  },

  /** Ids de los usuarios (de la lista) que quieren este tipo de alerta por este canal. */
  async recipientsFor(tx: TransactionClient, userIds: string[], channel: NotificationChannel, alertType: string) {
    if (userIds.length === 0) return [];
    const rows = await tx.notificationPreference.findMany({
      where: { userId: { in: userIds }, channel, alertType },
      select: { userId: true, channel: true, alertType: true, enabled: true },
    });
    return userIds.filter((userId) =>
      resolvePreference(
        rows.filter((r) => r.userId === userId),
        channel,
        alertType,
      ),
    );
  },
};
