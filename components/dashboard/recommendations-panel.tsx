import { ApplyReallocationButton } from "@/components/dashboard/apply-reallocation-button";
import { fromCents } from "@/lib/core/money";
import type { Recommendation } from "@/lib/core/recommendations/types";

function formatMoney(cents: number): string {
  return `$${fromCents(cents).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function RecommendationsPanel({ recommendations }: { recommendations: Recommendation[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Recomendaciones</h2>
      <p className="text-xs text-muted-foreground">
        Sugerencias basadas en tus datos registrados — nunca mueven dinero por sí solas ni constituyen asesoría
        financiera.
      </p>

      {recommendations.length === 0 ? (
        <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
          Todo en orden — no hay recomendaciones por ahora.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {recommendations.map((rec, index) => (
            <li key={`${rec.type}-${index}`} className="rounded-lg border border-border p-3 text-sm">
              <p className="font-medium">{rec.whatDetected}</p>
              <p className="text-muted-foreground">{rec.why}</p>
              <p className="mt-1">{rec.suggestion}</p>
              {rec.reallocation ? (
                <div className="mt-2">
                  <ApplyReallocationButton
                    // Key derivada de la sugerencia: si tras aplicar aparece otra
                    // (otro monto u otras categorías), el botón se monta de nuevo
                    // en vez de heredar "Redistribución aplicada." de la anterior.
                    key={`${rec.reallocation.fromAllocationId}-${rec.reallocation.toAllocationId}-${rec.reallocation.amountCents}`}
                    fromAllocationId={rec.reallocation.fromAllocationId}
                    toAllocationId={rec.reallocation.toAllocationId}
                    amountCents={rec.reallocation.amountCents}
                    amountLabel={formatMoney(rec.reallocation.amountCents)}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
