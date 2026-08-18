/**
 * Aritmética monetaria en centavos enteros — nunca floats para sumas/restas de
 * dinero (sección 90 del brief). Los ratios/proyecciones sí usan `number`
 * porque son estimaciones, no montos contables.
 */
export type Cents = number;

export function toCents(amount: number | string): Cents {
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(value)) {
    throw new Error(`Monto inválido: ${amount}`);
  }
  return Math.round(value * 100);
}

export function fromCents(cents: Cents): number {
  return cents / 100;
}

export function sumCents(...values: Cents[]): Cents {
  return values.reduce((total, value) => total + value, 0);
}
