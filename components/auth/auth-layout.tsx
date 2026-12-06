import type * as React from "react";
import { BellRing, PieChart, ShieldCheck, Sparkles } from "lucide-react";
import { IconBubble } from "@/components/ui/icon-bubble";

const FEATURES = [
  { icon: PieChart, title: "Presupuesto bajo control", text: "Asigna por categoría y mira en tiempo real cuánto llevas." },
  { icon: BellRing, title: "Alertas a tiempo", text: "Te avisamos antes de que una categoría se exceda." },
  { icon: ShieldCheck, title: "Tú decides", text: "Las recomendaciones nunca mueven dinero sin tu confirmación." },
];

/** Marco de las páginas públicas (login / registro): tarjeta elevada + panel de beneficios. */
export function AuthLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-8">
      <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
        <div className="hidden flex-col gap-8 lg:flex">
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="inline-flex size-14 items-center justify-center rounded-2xl text-primary-foreground neu-accent"
            >
              <Sparkles className="size-6" />
            </span>
            <div>
              <p className="text-2xl font-extrabold tracking-tight">Gestión Presupuestaria</p>
              <p className="text-sm text-muted-foreground">Controla, anticipa y optimiza tus finanzas.</p>
            </div>
          </div>
          <ul className="flex flex-col gap-5">
            {FEATURES.map(({ icon: Icon, title: featureTitle, text }) => (
              <li key={featureTitle} className="flex items-start gap-4">
                <IconBubble>
                  <Icon />
                </IconBubble>
                <div>
                  <p className="font-bold">{featureTitle}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-col gap-6 rounded-[2rem] p-7 neu-raised sm:p-10">
          <div className="flex flex-col items-center gap-3 text-center">
            <span
              aria-hidden
              className="inline-flex size-14 items-center justify-center rounded-2xl text-primary-foreground neu-accent lg:hidden"
            >
              <Sparkles className="size-6" />
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">Gestión Presupuestaria</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
