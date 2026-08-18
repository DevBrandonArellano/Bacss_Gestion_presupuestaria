export type BudgetAlertType = "THRESHOLD" | "PROJECTION" | "VELOCITY" | "IDLE";

export type AlertSeverity = "INFO" | "WARNING" | "CRITICAL";

export interface GeneratedAlert {
  type: BudgetAlertType;
  severity: AlertSeverity;
  message: string;
  /** Identifica el "bucket" de la alerta; solo cambia cuando la situación cambia de forma significativa (sección 46). */
  dedupeKey: string;
}
