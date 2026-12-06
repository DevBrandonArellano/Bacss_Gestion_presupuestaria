import { z } from "zod";

const MAX_CENTS = 100_000_000_000;

/** Validación compartida (acción del servidor y lectura del JSON guardado). */
export const adjustmentsSchema = z.object({
  incomeDeltaCents: z.number().int().min(-MAX_CENTS).max(MAX_CENTS),
  categories: z.record(
    z.string().min(1),
    z.object({
      budgetPercent: z.number().min(-100, "Un recorte no puede pasar del 100 %.").max(1000),
      extraSpendCents: z.number().int().min(0, "El gasto extra no puede ser negativo.").max(MAX_CENTS),
    }),
  ),
});
