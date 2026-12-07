import { CheckCircle2, Lightbulb } from "lucide-react";
import { ApplyReallocationButton } from "@/components/dashboard/apply-reallocation-button";
import { ReallocationFeedbackProvider } from "@/components/dashboard/reallocation-feedback";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import { fromCents } from "@/lib/core/money";
import type { Recommendation } from "@/lib/core/recommendations/types";
import { recommendationTexts } from "@/lib/i18n/insights";
import { getI18n } from "@/lib/i18n/server";

/** `canApply`: el rol puede cambiar presupuestos (si no, se muestra la sugerencia sin el botón). */
export async function RecommendationsPanel({ recommendations, canApply }: { recommendations: Recommendation[]; canApply: boolean }) {
  const i18n = await getI18n();
  const t = i18n.d.insights.dashboard;
  return (
    <section className="flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6">
      <div className="flex items-start gap-3">
        <IconBubble size="sm">
          <Lightbulb />
        </IconBubble>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-bold tracking-tight">{t.recommendationsTitle}</h2>
          <p className="text-xs text-muted-foreground">
            {t.recommendationsNote}
          </p>
        </div>
      </div>

      <ReallocationFeedbackProvider>
        {recommendations.length === 0 ? (
          <EmptyState icon={<CheckCircle2 />}>{t.recommendationsEmpty}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {recommendations.map((rec, index) => {
              const texts = recommendationTexts(i18n, rec);
              return (
              <li key={`${rec.type}-${index}`} className="flex flex-col gap-1.5 rounded-2xl p-4 text-sm neu-inset-sm">
                <p className="font-bold">{texts.whatDetected}</p>
                <p className="text-muted-foreground">{texts.why}</p>
                <p>{texts.suggestion}</p>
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
                      amountLabel={i18n.f.money(fromCents(rec.reallocation.amountCents))}
                    />
                  </div>
                ) : null}
              </li>
              );
            })}
          </ul>
        )}
      </ReallocationFeedbackProvider>
    </section>
  );
}
