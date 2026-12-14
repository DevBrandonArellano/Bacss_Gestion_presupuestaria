import { describe, expect, it } from "vitest";
import { buildLedger, computeAccountBalance, describeCredit, type LedgerEntryInput } from "@/lib/core/account-balance";

describe("computeAccountBalance", () => {
  it("suma apertura e ingresos, resta gastos, resta enviadas y suma recibidas", () => {
    expect(
      computeAccountBalance({
        openingBalance: 10_000,
        incomes: 50_000,
        expenses: 12_345,
        transfersOut: 20_000,
        transfersIn: 5_000,
      }),
    ).toBe(10_000 + 50_000 - 12_345 - 20_000 + 5_000);
  });

  it("una cuenta sin movimientos queda en su saldo inicial", () => {
    expect(computeAccountBalance({ openingBalance: 2_500, incomes: 0, expenses: 0, transfersOut: 0, transfersIn: 0 })).toBe(
      2_500,
    );
  });

  it("puede quedar negativa (sobregiro o deuda de tarjeta)", () => {
    expect(computeAccountBalance({ openingBalance: 0, incomes: 0, expenses: 3_000, transfersOut: 0, transfersIn: 0 })).toBe(
      -3_000,
    );
  });
});

describe("describeCredit", () => {
  it("en una tarjeta el saldo negativo es deuda y el cupo disponible es límite − deuda", () => {
    expect(describeCredit({ balance: -30_000, creditLimit: 100_000 })).toEqual({
      debt: 30_000,
      available: 70_000,
      usedPercent: 30,
    });
  });

  it("un pago mayor a la deuda deja saldo a favor: deuda 0 y cupo mayor al límite", () => {
    expect(describeCredit({ balance: 5_000, creditLimit: 100_000 })).toEqual({
      debt: 0,
      available: 105_000,
      usedPercent: 0,
    });
  });

  it("sobre el límite el cupo disponible es negativo y el uso pasa de 100 %", () => {
    expect(describeCredit({ balance: -120_000, creditLimit: 100_000 })).toEqual({
      debt: 120_000,
      available: -20_000,
      usedPercent: 120,
    });
  });

  it("sin límite configurado no hay cupo ni porcentaje", () => {
    expect(describeCredit({ balance: -1_000, creditLimit: null })).toEqual({ debt: 1_000, available: null, usedPercent: null });
  });
});

describe("buildLedger", () => {
  const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
  const entries: LedgerEntryInput[] = [
    { id: "e1", kind: "EXPENSE", date: d("2026-12-03"), createdAt: d("2026-12-03"), amount: 2_000, label: "Café" },
    { id: "i1", kind: "INCOME", date: d("2026-12-01"), createdAt: d("2026-12-01"), amount: 100_000, label: "Sueldo" },
    { id: "t1", kind: "TRANSFER_OUT", date: d("2026-12-03"), createdAt: d("2026-12-02"), amount: 30_000, label: "→ Ahorro" },
    { id: "t2", kind: "TRANSFER_IN", date: d("2026-12-05"), createdAt: d("2026-12-05"), amount: 5_000, label: "← Ahorro" },
  ];

  it("ordena del más reciente al más antiguo con saldo corrido después de cada movimiento", () => {
    const ledger = buildLedger(10_000, entries);
    expect(ledger.map((e) => [e.id, e.signedAmount, e.balanceAfter])).toEqual([
      ["t2", 5_000, 83_000],
      ["e1", -2_000, 78_000],
      ["t1", -30_000, 80_000],
      ["i1", 100_000, 110_000],
    ]);
  });

  it("el saldo del primer elemento coincide con computeAccountBalance", () => {
    const ledger = buildLedger(10_000, entries);
    expect(ledger[0].balanceAfter).toBe(
      computeAccountBalance({ openingBalance: 10_000, incomes: 100_000, expenses: 2_000, transfersOut: 30_000, transfersIn: 5_000 }),
    );
  });

  it("sin movimientos devuelve una lista vacía", () => {
    expect(buildLedger(10_000, [])).toEqual([]);
  });
});
