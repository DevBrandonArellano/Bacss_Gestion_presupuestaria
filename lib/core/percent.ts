/**
 * Porcentaje para MOSTRAR (nunca para calcular estados: eso usa el valor exacto).
 *
 * Trunca en vez de redondear para que el número que ve la persona no cruce un
 * umbral que el estado real no cruzó: 84.99% (ATTENTION, umbral de riesgo 85%)
 * se muestra "84%", no "85%". Con umbrales enteros, lo mostrado ≥ umbral si y
 * solo si el valor real ≥ umbral.
 *
 * El épsilon absorbe el error de coma flotante de `(a / b) * 100`
 * (p. ej. (29 / 100) * 100 === 28.999999999999996), que sin él perdería un punto.
 */
export function displayPercent(value: number): number {
  if (!Number.isFinite(value)) return value;
  return Math.floor(value + 1e-9);
}
