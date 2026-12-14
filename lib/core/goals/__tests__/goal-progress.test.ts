import { describe, expect, it } from "vitest";
import { computeGoalProgress, monthsUntil } from "@/lib/core/goals/goal-progress";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const today = d("2026-12-06");

describe("monthsUntil", () => {
  it("cuenta meses calendario, redondeando hacia arriba los días sueltos", () => {
    expect(monthsUntil(today, d("2027-01-06"))).toBe(1);
    expect(monthsUntil(today, d("2027-01-07"))).toBe(2);
    expect(monthsUntil(today, d("2026-12-31"))).toBe(1);
    expect(monthsUntil(today, d("2027-12-06"))).toBe(12);
  });

  it("hoy o en el pasado son 0 meses", () => {
    expect(monthsUntil(today, today)).toBe(0);
    expect(monthsUntil(today, d("2026-11-01"))).toBe(0);
  });
});

describe("computeGoalProgress", () => {
  it("meta cumplida: 100 %, nada pendiente y estado COMPLETED aunque se pase", () => {
    const p = computeGoalProgress({ targetCents: 100_000, currentCents: 120_000, targetDate: d("2027-06-01"), today, contributions: [] });
    expect(p).toMatchObject({ status: "COMPLETED", percent: 100, remainingCents: 0, monthlyNeededCents: 0 });
  });

  it("sin fecha meta: no hay aporte mensual necesario; la fecha estimada sale del ritmo de los últimos 3 meses", () => {
    const p = computeGoalProgress({
      targetCents: 100_000,
      currentCents: 40_000,
      targetDate: null,
      today,
      contributions: [
        { date: d("2026-10-10"), amountCents: 20_000 },
        { date: d("2026-11-10"), amountCents: 20_000 },
        { date: d("2026-06-10"), amountCents: 50_000 }, // fuera de la ventana de 90 días
      ],
    });
    expect(p.status).toBe("NO_DATE");
    expect(p.percent).toBe(40);
    expect(p.remainingCents).toBe(60_000);
    expect(p.monthlyNeededCents).toBeNull();
    // 40 000 en 3 meses → 13 334/mes (redondeo hacia arriba) → 60 000 / 13 334 = 4.5 → 5 meses.
    expect(p.monthlyPaceCents).toBe(13_334);
    expect(p.projectedDate).toEqual(d("2027-05-06"));
  });

  it("con fecha: el ritmo alcanza → ON_TRACK; no alcanza → BEHIND", () => {
    const base = { targetCents: 120_000, currentCents: 0, targetDate: d("2027-12-06"), today };
    const onTrack = computeGoalProgress({ ...base, contributions: [{ date: d("2026-12-01"), amountCents: 30_000 }] });
    expect(onTrack.monthlyNeededCents).toBe(10_000);
    expect(onTrack.monthlyPaceCents).toBe(10_000);
    expect(onTrack.status).toBe("ON_TRACK");
    const behind = computeGoalProgress({ ...base, contributions: [{ date: d("2026-12-01"), amountCents: 3_000 }] });
    expect(behind.status).toBe("BEHIND");
  });

  it("los retiros restan del ritmo; sin ritmo positivo no hay fecha estimada", () => {
    const p = computeGoalProgress({
      targetCents: 100_000,
      currentCents: 10_000,
      targetDate: null,
      today,
      contributions: [
        { date: d("2026-11-01"), amountCents: 20_000 },
        { date: d("2026-11-20"), amountCents: -20_000 },
      ],
    });
    expect(p.monthlyPaceCents).toBe(0);
    expect(p.projectedDate).toBeNull();
  });

  it("fecha vencida sin cumplir: OVERDUE y todo lo pendiente como aporte necesario", () => {
    const p = computeGoalProgress({ targetCents: 50_000, currentCents: 20_000, targetDate: d("2026-11-30"), today, contributions: [] });
    expect(p.status).toBe("OVERDUE");
    expect(p.monthlyNeededCents).toBe(30_000);
  });

  it("el mismo día de la fecha meta todavía no está vencida: hay que aportar todo este mes", () => {
    const p = computeGoalProgress({ targetCents: 50_000, currentCents: 20_000, targetDate: today, today, contributions: [] });
    expect(p.status).toBe("BEHIND");
    expect(p.monthlyNeededCents).toBe(30_000);
  });

  it("el porcentaje se trunca (99.9 % no se muestra como 100 %)", () => {
    const p = computeGoalProgress({ targetCents: 100_000, currentCents: 99_900, targetDate: null, today, contributions: [] });
    expect(p.percent).toBe(99);
  });
});

describe("computeGoalProgress: inicio de la meta", () => {
  it("el monto inicial no cuenta como ritmo de ahorro", () => {
    const p = computeGoalProgress({
      targetCents: 300_000,
      currentCents: 45_000,
      targetDate: null,
      today,
      startDate: d("2026-12-06"),
      contributions: [{ date: d("2026-12-06"), amountCents: 45_000, isOpening: true }],
    });
    expect(p.monthlyPaceCents).toBe(0);
  });

  it("una meta recién creada (menos de un mes) y sin aportes propios está NEW, no atrasada", () => {
    const p = computeGoalProgress({
      targetCents: 300_000,
      currentCents: 45_000,
      targetDate: d("2027-12-06"),
      today,
      startDate: d("2026-11-20"),
      contributions: [{ date: d("2026-11-20"), amountCents: 45_000, isOpening: true }],
    });
    expect(p.status).toBe("NEW");
    expect(p.monthlyNeededCents).toBe(21_250);
  });

  it("el ritmo se promedia sobre el tiempo que lleva la meta (mínimo un mes), no siempre sobre 3 meses", () => {
    const p = computeGoalProgress({
      targetCents: 100_000,
      currentCents: 20_000,
      targetDate: null,
      today,
      startDate: d("2026-11-06"), // 30 días
      contributions: [{ date: d("2026-11-20"), amountCents: 20_000 }],
    });
    expect(p.monthlyPaceCents).toBe(20_000);
    const young = computeGoalProgress({
      targetCents: 100_000,
      currentCents: 20_000,
      targetDate: null,
      today,
      startDate: d("2026-12-01"), // 5 días: se cuenta como un mes
      contributions: [{ date: d("2026-12-02"), amountCents: 20_000 }],
    });
    expect(young.monthlyPaceCents).toBe(20_000);
  });
});
