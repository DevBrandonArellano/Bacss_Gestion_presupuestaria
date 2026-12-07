import Link from "next/link";
import type * as React from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

/**
 * Aviso cuando falta algo para poder registrar un movimiento: dice qué falta
 * y lleva directo a donde se crea.
 */
export async function SetupNeeded({
  icon,
  action,
  missing,
}: {
  icon: React.ReactNode;
  action: string;
  missing: { label: string; href: string }[];
}) {
  const { d } = await getI18n();
  return (
    <EmptyState icon={icon}>
      <p>{interpolate(d.movements.setup.intro, { action })}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {missing.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="inline-flex rounded-full px-3 py-1.5 font-semibold text-primary neu-raised-xs hover:underline"
            >
              {item.label} →
            </Link>
          </li>
        ))}
      </ul>
    </EmptyState>
  );
}
