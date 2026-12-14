import type { AlertMessageCode, MessageParams } from "@/lib/core/alerts/types";
import type { Recommendation } from "@/lib/core/recommendations/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import type { Formatters } from "@/lib/i18n/format";
import { interpolate } from "@/lib/i18n/translate";

type Texts = { d: Pick<Dictionary, "insights">; f: Formatters };

/** Parámetros listos para el texto: `...Cents` como dinero, números con los separadores del idioma. */
function formatParams(params: MessageParams, f: Formatters): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    out[key] = typeof value === "string" ? value : key.endsWith("Cents") ? f.money(value / 100) : f.number(value);
  }
  return out;
}

/** Texto de una alerta (de los motores o guardada en una notificación) en el idioma de `d`. */
export function alertText({ d, f }: Texts, alert: { code: AlertMessageCode; params: MessageParams }): string {
  return interpolate(d.insights.alerts[alert.code], formatParams(alert.params, f));
}

export interface RecommendationTexts {
  whatDetected: string;
  why: string;
  suggestion: string;
}

export function recommendationTexts({ d, f }: Texts, rec: Pick<Recommendation, "type" | "params">): RecommendationTexts {
  const t = d.insights.recommendations[rec.type];
  const params = formatParams(rec.params, f);
  // Solo el riesgo de exceso tiene una variante para cuando aún no hay historial.
  const why = rec.type === "OVERBUDGET_RISK" && rec.params.avg === undefined ? d.insights.recommendations.OVERBUDGET_RISK.whyNoHistory : t.why;
  return {
    whatDetected: interpolate(t.what, params),
    why: interpolate(why, params),
    suggestion: interpolate(t.suggestion, params),
  };
}
