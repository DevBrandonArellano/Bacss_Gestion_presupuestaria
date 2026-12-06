import { CheckCircle2, Lightbulb } from "lucide-react";
import { ApplyReallocationButton } from "@/components/dashboard/apply-reallocation-button";
import { ReallocationFeedbackProvider } from "@/components/dashboard/reallocation-feedback";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import { fromCents } from "@/lib/core/money";
import type { Recommendation } from "@/lib/core/recommendations/types";
import { formatMoney } from "@/lib/format";

/** `canApply`: el rol puede cambiar presupuestos (si no, se muestra la sugerencia sin el botón). */
export function RecommendationsPanel({ recommendations, canApply }: { recommendations: Recommendation[]; canApply: boolean }) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6">
      <div className="flex items-start gap-3">
        <IconBubble size="sm">
          <Lightbulb />
        </IconBubble>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-bold tracking-tight">Recomendaciones</h2>
          <p className="text-xs text-muted-foreground">
            Sugerencias basadas en tus datos registrados — nunca mueven dinero por sí solas ni constituyen asesoría
            financiera.
          </p>
        </div>
      </div>

      <ReallocationFeedbackProvider>
        {recommendations.length === 0 ? (
          <EmptyState icon={<CheckCircle2 />}>Todo en orden — no hay recomendaciones por ahora.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {recommendations.map((rec, index) => (
              <li key={`${rec.type}-${index}`} className="flex flex-col gap-1.5 rounded-2xl p-4 text-sm neu-inset-sm">
                <p className="font-bold">{rec.whatDetected}</p>
                <p className="text-muted-foreground">{rec.why}</p>
                <p>{rec.suggestion}</p>
                {rec.reallocation && canApply ? (
                  <div className="mt-2">
                    <ApplyReallocationButton
                      // Key derivada de la sugerencia: si tras aplicar aparece otra
                      // (otro monto u otras categorías), el botón se monta de nuevo
                      // en vez de heredar el estado de la anterior.
                      key={`${rec.reallocation.fromAllocationId}-${rec.reallocation.toAllocationId}-${rec.reallocation.amountCents}`}
                      fromAllocationId={rec.reallocation.fromAllocationId}
                      toAllocationId={rec.reallocation.toAllocationId}
                      amountCents={rec.reallocation.amountCents}
                      amountLabel={formatMoney(fromCents(rec.reallocation.amountCents))}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </ReallocationFeedbackProvider>
    </section>
  );
}
