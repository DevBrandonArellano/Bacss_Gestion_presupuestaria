import { describe, expect, it } from "vitest";
import { evaluateCategoryAlerts, type CategoryAlertContext } from "@/lib/core/alerts/budget-alert-engine";
import type { GeneratedAlert } from "@/lib/core/alerts/types";
import { computeCategoryStatus } from "@/lib/core/budget-engine";
import { parseCsv } from "@/lib/core/import/csv";
import { buildImportPreview } from "@/lib/core/import/preview";
import { toCents } from "@/lib/core/money";
import {
  detectReallocationOpportunities,
  evaluateCategoryRecommendations,
  type CategoryRecommendationInput,
} from "@/lib/core/recommendations/recommendation-engine";
import type { Recommendation } from "@/lib/core/recommendations/types";
import { ALL_SECTIONS, getDictionary } from "@/lib/i18n/dictionary";
import { createFormatters } from "@/lib/i18n/format";
import { alertText, recommendationTexts } from "@/lib/i18n/insights";
import { LOCALES, type Locale } from "@/lib/i18n/locales";
import { budgetAlertMessageData, notificationTexts } from "@/lib/i18n/notifications";
import { interpolate } from "@/lib/i18n/translate";

const texts = (locale: Locale) => ({ d: getDictionary(locale), f: createFormatters(locale) });

/** Hojas del árbol de textos: `ruta → texto`. */
function leaves(value: unknown, path = ""): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof value === "string") {
    out.set(path, value);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => leaves(item, `${path}[${index}]`).forEach((v, k) => out.set(k, v)));
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) leaves(item, path ? `${path}.${key}` : key).forEach((v, k) => out.set(k, v));
  }
  return out;
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("diccionario", () => {
  for (const [name, section] of Object.entries(ALL_SECTIONS)) {
    const reference = leaves(section.es);

    for (const locale of LOCALES.filter((l) => l !== "es")) {
      it(`${name}.${locale}: mismas claves y mismos {marcadores} que el español`, () => {
        const translated = leaves(section[locale]);
        expect([...translated.keys()].sort()).toEqual([...reference.keys()].sort());
        const mismatched = [...reference].filter(([key, es]) => {
          const other = translated.get(key) ?? "";
          return JSON.stringify(placeholders(other)) !== JSON.stringify(placeholders(es));
        });
        expect(mismatched.map(([key]) => key)).toEqual([]);
      });
    }

    it(`${name}: ningún texto vacío en ningún idioma`, () => {
      for (const locale of LOCALES) {
        const empty = [...leaves(section[locale])].filter(([, text]) => text.trim() === "").map(([key]) => key);
        expect(empty, locale).toEqual([]);
      }
    });
  }
});

/** Contextos que, entre todos, disparan las cinco variantes de alerta. */
function alertSamples(): GeneratedAlert[] {
  const ctx = (budgeted: number, spent: number, overrides: Partial<CategoryAlertContext> = {}): CategoryAlertContext => ({
    categoryName: "Alimentación",
    status: computeCategoryStatus({ budgeted: toCents(budgeted), spent: toCents(spent) }),
    projectedClosingSpend: toCents(spent),
    percentTimeElapsed: 50,
    remainingDays: 12,
    ...overrides,
  });
  return [
    ...evaluateCategoryAlerts(ctx(500, 410, { percentTimeElapsed: 60 })),
    ...evaluateCategoryAlerts(ctx(500, 620)),
    ...evaluateCategoryAlerts(ctx(500, 300, { projectedClosingSpend: toCents(750), percentTimeElapsed: 20 })),
    ...evaluateCategoryAlerts(ctx(1000, 50, { percentTimeElapsed: 80, remainingDays: 3 })),
  ];
}

describe("alertas en los cuatro idiomas", () => {
  const alerts = alertSamples();

  it("las muestras cubren todos los códigos de alerta", () => {
    expect(new Set(alerts.map((a) => a.code))).toEqual(
      new Set(["THRESHOLD_USED", "THRESHOLD_EXCEEDED", "PROJECTION", "VELOCITY", "IDLE"]),
    );
  });

  it("el texto en español es exactamente el `message` del motor", () => {
    for (const alert of alerts) expect(alertText(texts("es"), alert)).toBe(alert.message);
  });

  it("en los demás idiomas se arma sin marcadores sueltos y con el nombre de la categoría", () => {
    for (const locale of LOCALES) {
      for (const alert of alerts) {
        const text = alertText(texts(locale), alert);
        expect(text).not.toMatch(/\{\w+\}/);
        expect(text).toContain("Alimentación");
      }
    }
  });

  it("una notificación con messageData se lee en el idioma de quien la abre; sin él, queda el texto guardado", () => {
    const alert = alerts[0];
    const stored = { title: "Alimentación: Alerta de presupuesto", body: alert.message };
    const messageData = budgetAlertMessageData(alert, "Alimentación");

    expect(notificationTexts(texts("es"), { ...stored, messageData })).toEqual(stored);
    const en = notificationTexts(texts("en"), { ...stored, messageData });
    expect(en.title).toBe("Alimentación: Budget alert");
    expect(en.body).toBe(alertText(texts("en"), alert));
    expect(notificationTexts(texts("en"), { ...stored, messageData: null })).toEqual(stored);
    expect(notificationTexts(texts("en"), { ...stored, messageData: { kind: "otra" } })).toEqual(stored);
  });
});

describe("recomendaciones en los cuatro idiomas", () => {
  const cat = (overrides: Partial<CategoryRecommendationInput> & { budgeted: number; spent: number }): CategoryRecommendationInput => {
    const { budgeted, spent, ...rest } = overrides;
    return {
      categoryId: "cat-1",
      categoryName: "Alimentación",
      status: computeCategoryStatus({ budgeted: toCents(budgeted), spent: toCents(spent) }),
      remainingDays: 10,
      ...rest,
    };
  };
  const recs: Recommendation[] = [
    ...evaluateCategoryRecommendations(cat({ budgeted: 500, spent: 450 })),
    ...evaluateCategoryRecommendations(cat({ budgeted: 500, spent: 450, historicalAveragePercentUsed: 60 })),
    ...evaluateCategoryRecommendations(cat({ budgeted: 1000, spent: 50, remainingDays: 3 })),
    ...detectReallocationOpportunities([
      cat({ categoryId: "a", categoryName: "Alimentación", budgeted: 500, spent: 450 }),
      cat({ categoryId: "b", categoryName: "Entretenimiento", budgeted: 500, spent: 100 }),
    ]),
  ];

  it("hay al menos una muestra por tipo producido", () => {
    expect(recs.length).toBeGreaterThan(2);
  });

  it("el texto en español coincide con el del motor", () => {
    for (const rec of recs) {
      expect(recommendationTexts(texts("es"), rec)).toEqual({ whatDetected: rec.whatDetected, why: rec.why, suggestion: rec.suggestion });
    }
  });

  it("ningún idioma deja marcadores sin reemplazar", () => {
    for (const locale of LOCALES) {
      for (const rec of recs) {
        for (const text of Object.values(recommendationTexts(texts(locale), rec))) expect(text).not.toMatch(/\{\w+\}/);
      }
    }
  });
});

describe("errores de la vista previa de importación", () => {
  it("el texto en español del código coincide con el `error` que guarda el motor", () => {
    const csv = "fecha,descripcion,monto\n31/02/2026,Pan,-10\n01/03/2026,Pan,abc\n02/03/2026,Pan,0\n03/03/2026,,-5\n";
    const preview = buildImportPreview({
      rows: parseCsv(csv),
      mapping: { date: 0, description: 1, amount: 2, hasHeader: true },
      signMode: "SIGNED",
      existingFingerprints: new Set(),
      rules: [],
    });
    const errors = preview.rows.filter((row) => row.status === "ERROR");
    expect(errors.map((row) => row.errorCode)).toEqual(["invalidDate", "invalidAmount", "zeroAmount", "missingDescription"]);
    const es = getDictionary("es").importer.rowErrors;
    for (const row of errors) expect(interpolate(es[row.errorCode!], { value: row.errorValue ?? "" })).toBe(row.error);
  });
});
