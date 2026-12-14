import { describe, expect, it } from "vitest";
import { createFormatters } from "@/lib/i18n/format";
import { isLocale, LOCALES, matchLocale } from "@/lib/i18n/locales";
import { interpolate, plural } from "@/lib/i18n/translate";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("locales", () => {
  it("soporta español, inglés, francés y portugués", () => {
    expect(LOCALES).toEqual(["es", "en", "fr", "pt"]);
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("elige el idioma del navegador por preferencia (q) y subetiqueta principal", () => {
    expect(matchLocale("en-US,en;q=0.9")).toBe("en");
    expect(matchLocale("de-DE,fr;q=0.8,en;q=0.5")).toBe("fr");
    expect(matchLocale("pt-BR")).toBe("pt");
    expect(matchLocale("en;q=0.2,es-EC;q=0.9")).toBe("es");
    expect(matchLocale("de-DE,ja")).toBe("es");
    expect(matchLocale(null)).toBe("es");
    expect(matchLocale("")).toBe("es");
  });
});

describe("interpolate y plural", () => {
  it("reemplaza {claves}; deja intactas las que no vienen", () => {
    expect(interpolate("Hola {name}, tienes {n}", { name: "Ana", n: 3 })).toBe("Hola Ana, tienes 3");
    expect(interpolate("Sin {x}", {})).toBe("Sin {x}");
  });

  it("elige la forma según las reglas del idioma e interpola {count}", () => {
    const forms = { one: "{count} mes", other: "{count} meses" };
    expect(plural("es", forms, 1)).toBe("1 mes");
    expect(plural("es", forms, 0)).toBe("0 meses");
    expect(plural("es", forms, 12)).toBe("12 meses");
    // En francés 0 y 1 son singular.
    expect(plural("fr", { one: "{count} mois", other: "{count} mois" }, 0)).toBe("0 mois");
    expect(plural("fr", { one: "{count} jour", other: "{count} jours" }, 0)).toBe("0 jour");
  });
});

describe("formatos por idioma", () => {
  it("montos: el español y el inglés conservan $1,234.56; francés y portugués usan sus separadores", () => {
    expect(createFormatters("es").money(-1234.5)).toBe("-$1,234.50");
    expect(createFormatters("en").money(1234.56)).toBe("$1,234.56");
    expect(createFormatters("fr").money(1234.56)).toBe("1 234,56 $");
    expect(createFormatters("fr").money(-1234.56)).toBe("-1 234,56 $");
    expect(createFormatters("pt").money(1234.56)).toBe("$ 1.234,56");
    expect(createFormatters("es").money(-0.001)).toBe("$0.00");
    expect(createFormatters("en").moneyShort(-1234.56)).toBe("-$1,235");
  });

  it("fechas date-only en UTC con el orden de cada idioma", () => {
    const date = d("2026-12-31");
    expect(createFormatters("es").date(date)).toBe("31/12/2026");
    expect(createFormatters("en").date(date)).toBe("12/31/2026");
    expect(createFormatters("fr").date(date)).toBe("31/12/2026");
    expect(createFormatters("pt").date(date)).toBe("31/12/2026");
  });

  it("tiempo relativo", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    const ago = (ms: number) => new Date(now.getTime() - ms);
    expect(createFormatters("es").relative(ago(10_000), now)).toBe("hace un momento");
    expect(createFormatters("es").relative(ago(5 * 60_000), now)).toBe("hace 5 minutos");
    expect(createFormatters("en").relative(ago(2 * 3_600_000), now)).toBe("2 hours ago");
    expect(createFormatters("fr").relative(ago(86_400_000), now)).toBe("il y a 1 jour");
    expect(createFormatters("pt").relative(ago(3 * 86_400_000), now)).toBe("há 3 dias");
    expect(createFormatters("en").relative(d("2026-11-01"), now)).toBe("11/01/2026");
  });
});
