export type NotificationChannel = "INAPP" | "EMAIL" | "WHATSAPP" | "PUSH";

export type NotificationKind = "WARNING" | "CRITICAL" | "INFO" | "RECOMMENDATION";

export interface NotificationPayload {
  userId: string;
  type: NotificationKind;
  /** Identifica la regla de alerta que originó el envío (para preferencias y dedupe), p.ej. "THRESHOLD_70". */
  alertType: string;
  title: string;
  body: string;
}
