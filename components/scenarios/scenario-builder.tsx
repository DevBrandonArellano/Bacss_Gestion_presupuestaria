"use client";

import { useActionState, useMemo, useState } from "react";
import { FlaskConical } from "lucide-react";
import { ForecastPanel } from "@/components/scenarios/forecast-panel";
import { ScenarioTable } from "@/components/scenarios/scenario-table";
import { Button } from "@/components/ui/button";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ForecastBase } from "@/lib/core/scenarios/forecast";
import { simulateScenario, type ScenarioAdjustments, type ScenarioBase } from "@/lib/core/scenarios/simulate";
import { createScenarioAction, type ActionState } from "@/lib/data/scenarios/actions";

const initialState: ActionState = {};

/** Número de un input; vacío o inválido cuenta como 0. */
function num(value: string): number {
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/** Arma un escenario y muestra el resultado en vivo (el motor es puro: corre igual en el navegador y al guardar). */
export function ScenarioBuilder({ base, forecastBase }: { base: ScenarioBase; forecastBase: ForecastBase }) {
  const [state, formAction, isPending] = useActionState(createScenarioAction, initialState);
  const [income, setIncome] = useState("");
  const [rows, setRows] = useState<Record<string, { percent: string; extra: string }>>({});

  const adjustments: ScenarioAdjustments = useMemo(
    () => ({
      incomeDeltaCents: Math.round(num(income) * 100),
      categories: Object.fromEntries(
        Object.entries(rows)
          .map(([id, r]) => [id, { budgetPercent: Math.max(-100, num(r.percent)), extraSpendCents: Math.max(0, Math.round(num(r.extra) * 100)) }] as const)
          .filter(([, a]) => a.budgetPercent !== 0 || a.extraSpendCents !== 0),
      ),
    }),
    [income, rows],
  );
  const result = useMemo(() => simulateScenario(base, adjustments), [base, adjustments]);

  function setRow(id: string, field: "percent" | "extra", value: string) {
    setRows((current) => ({ ...current, [id]: { ...(current[id] ?? { percent: "", extra: "" }), [field]: value } }));
  }

  return (
    <form action={formAction} className="flex flex-col gap-5 rounded-3xl p-5 neu-raised sm:p-6">
      <FormHeading icon={<FlaskConical />} title="Nuevo escenario" description="Cambia los valores y mira el efecto al instante. Nada se mueve hasta que tú lo decidas." />
      <input type="hidden" name="adjustments" value={JSON.stringify(adjustments)} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nombre</Label>
          <Input id="name" name="name" placeholder="Recortar salidas" maxLength={80} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="incomeDelta">Ingreso adicional (o menos ingreso, en negativo)</Label>
          <Input id="incomeDelta" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="0" />
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Ajustes por categoría</legend>
        {base.categories.map((category) => (
          <div key={category.categoryId} className="grid grid-cols-1 items-end gap-3 rounded-2xl p-3 neu-inset-sm sm:grid-cols-[1fr_10rem_10rem]">
            <span className="text-sm font-semibold">{category.name}</span>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`pct-${category.categoryId}`} className="text-xs">
                Presupuesto ±%<span className="sr-only"> ({category.name})</span>
              </Label>
              <Input
                id={`pct-${category.categoryId}`}
                inputMode="decimal"
                value={rows[category.categoryId]?.percent ?? ""}
                onChange={(e) => setRow(category.categoryId, "percent", e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`extra-${category.categoryId}`} className="text-xs">
                Gasto extra<span className="sr-only"> ({category.name})</span>
              </Label>
              <Input
                id={`extra-${category.categoryId}`}
                inputMode="decimal"
                value={rows[category.categoryId]?.extra ?? ""}
                onChange={(e) => setRow(category.categoryId, "extra", e.target.value)}
                placeholder="0"
              />
            </div>
          </div>
        ))}
      </fieldset>
      <section aria-label="Resultado del escenario">
        <ScenarioTable result={result} caption="Resultado del escenario" />
      </section>
      <ForecastPanel base={forecastBase} adjustments={adjustments} />
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending} size="lg" className="w-fit">
        {isPending ? "Guardando..." : "Guardar escenario"}
      </Button>
    </form>
  );
}
