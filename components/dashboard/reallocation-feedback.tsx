"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, X } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { interpolate } from "@/lib/i18n/translate";

interface ReallocationFeedback {
  notifyApplied: (amountLabel: string) => void;
}

const ReallocationFeedbackContext = createContext<ReallocationFeedback | null>(null);

const AUTO_DISMISS_MS = 8000;

/**
 * H18: tras confirmar una redistribución, `revalidatePath("/")` recalcula las
 * recomendaciones; si la categoría sale de riesgo, el ítem (y su botón) se
 * desmonta y el aviso de éxito nunca se veía. El aviso vive aquí, a nivel del
 * panel, que sigue montado tras la revalidación.
 */
export function ReallocationFeedbackProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const { d } = useI18n();
  const t = d.insights.dashboard;

  const notifyApplied = useCallback(
    (amountLabel: string) => {
      setMessage(interpolate(t.appliedDetail, { amount: amountLabel }));
    },
    [t.appliedDetail],
  );

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <ReallocationFeedbackContext.Provider value={{ notifyApplied }}>
      <div role="status" aria-live="polite">
        {message ? (
          <div className="mb-3 flex items-center gap-3 rounded-2xl p-3.5 text-sm neu-inset-sm animate-in fade-in-0 slide-in-from-top-1">
            <CheckCircle2 className="size-5 shrink-0" style={{ color: "var(--color-status-good)" }} aria-hidden />
            <p className="flex-1">
              <span className="font-bold" style={{ color: "var(--color-status-good)" }}>
                {t.applied}
              </span>{" "}
              <span className="text-muted-foreground">{message}</span>
            </p>
            <button
              type="button"
              onClick={() => setMessage(null)}
              aria-label={t.closeNotice}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground neu-raised-xs hover:text-foreground active:neu-inset-sm"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
      {children}
    </ReallocationFeedbackContext.Provider>
  );
}

export function useReallocationFeedback(): ReallocationFeedback {
  const value = useContext(ReallocationFeedbackContext);
  // Sin provider (uso aislado del botón) el aviso simplemente no se muestra.
  return value ?? { notifyApplied: () => {} };
}
