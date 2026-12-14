import { z } from "zod";
import type { BudgetAlertType, GeneratedAlert } from "@/lib/core/alerts/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import type { Formatters } from "@/lib/i18n/format";
import { alertText } from "@/lib/i18n/insights";
import { interpolate } from "@/lib/i18n/translate";

type Texts = { d: Pick<Dictionary, "insights" | "notifications">; f: Formatters };

const ALERT_CODES = ["THRESHOLD_EXCEEDED", "THRESHOLD_USED", "PROJECTION", "VELOCITY", "IDLE"] as const;
const ALERT_TYPES = ["THRESHOLD", "PROJECTION", "VELOCITY", "IDLE"] as const;

/** Lo que se guarda en `notifications.messageData` para volver a armar el texto en cualquier idioma. */
const messageDataSchema = z.object({
  kind: z.literal("budgetAlert"),
  alertType: z.enum(ALERT_TYPES),
  category: z.string(),
  code: z.enum(ALERT_CODES),
  params: z.record(z.string(), z.union([z.string(), z.number()])),
});

export type NotificationMessageData = z.infer<typeof messageDataSchema>;

export function budgetAlertMessageData(alert: Pick<GeneratedAlert, "type" | "code" | "params">, category: string): NotificationMessageData {
  return { kind: "budgetAlert", alertType: alert.type, category, code: alert.code, params: alert.params };
}

export function alertNotificationTitle({ d }: Pick<Texts, "d">, category: string, type: BudgetAlertType): string {
  return interpolate(d.notifications.alertTitle, { category, type: d.notifications.alertTypes[type] });
}

/**
 * Título y cuerpo de una notificación en el idioma de `d`. Las que traen
 * `messageData` válido se arman de nuevo; las antiguas (o con datos que ya no
 * se reconocen) muestran el texto guardado al crearlas.
 */
export function notificationTexts(
  texts: Texts,
  notification: { title: string; body: string; messageData: unknown },
): { title: string; body: string } {
  const parsed = messageDataSchema.safeParse(notification.messageData);
  if (!parsed.success) return { title: notification.title, body: notification.body };
  const data = parsed.data;
  return { title: alertNotificationTitle(texts, data.category, data.alertType), body: alertText(texts, data) };
}
