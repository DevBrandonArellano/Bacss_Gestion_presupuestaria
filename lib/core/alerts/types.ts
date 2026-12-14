export type BudgetAlertType = "THRESHOLD" | "PROJECTION" | "VELOCITY" | "IDLE";

export type AlertSeverity = "INFO" | "WARNING" | "CRITICAL";

/** Qué texto corresponde a la alerta (`insights.alerts.<code>` en lib/i18n). */
export type AlertMessageCode = "THRESHOLD_EXCEEDED" | "THRESHOLD_USED" | "PROJECTION" | "VELOCITY" | "IDLE";

/**
 * Datos para armar el texto en cualquier idioma. Convención: las claves que
 * terminan en `Cents` son montos en centavos; el resto, texto o números.
 */
export type MessageParams = Record<string, string | number>;

export interface GeneratedAlert {
  type: BudgetAlertType;
  severity: AlertSeverity;
  /** Texto en español (registro histórico y notificaciones antiguas). */
  message: string;
  code: AlertMessageCode;
  params: MessageParams;
  /** Identifica el "bucket" de la alerta; solo cambia cuando la situación cambia de forma significativa (sección 46). */
  dedupeKey: string;
}
