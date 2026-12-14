import type * as React from "react";
import { BellRing, PieChart, ShieldCheck, Sparkles } from "lucide-react";
import { LanguageSelect } from "@/components/i18n/language-select";
import { IconBubble } from "@/components/ui/icon-bubble";
import { getI18n } from "@/lib/i18n/server";

const FEATURE_ICONS = [PieChart, BellRing, ShieldCheck];

/** Marco de las páginas públicas (login / registro): tarjeta elevada + panel de beneficios. */
export async function AuthLayout({ title, children }: { title: string; children: React.ReactNode }) {
  const { d } = await getI18n();
  return (
    <div className="relative flex min-h-screen items-center justify-center p-4 pt-20 sm:p-8 sm:pt-20 lg:pt-8">
      <LanguageSelect className="absolute top-4 right-4 sm:top-6 sm:right-8" />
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
              <p className="text-2xl font-extrabold tracking-tight">{d.shell.meta.title}</p>
              <p className="text-sm text-muted-foreground">{d.auth.tagline}</p>
            </div>
          </div>
          <ul className="flex flex-col gap-5">
            {d.auth.features.map(({ title: featureTitle, text }, index) => {
              const Icon = FEATURE_ICONS[index];
              return (
              <li key={featureTitle} className="flex items-start gap-4">
                <IconBubble>
                  <Icon />
                </IconBubble>
                <div>
                  <p className="font-bold">{featureTitle}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
              );
            })}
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
            <p className="text-sm text-muted-foreground">{d.shell.meta.title}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
