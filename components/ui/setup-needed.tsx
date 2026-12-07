import Link from "next/link";
import type * as React from "react";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Aviso cuando falta algo para poder registrar un movimiento: dice qué falta
 * y lleva directo a donde se crea.
 */
export function SetupNeeded({
  icon,
  action,
  missing,
}: {
  icon: React.ReactNode;
  action: string;
  missing: { label: string; href: string }[];
}) {
  return (
    <EmptyState icon={icon}>
      <p>Para {action} primero necesitas:</p>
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
