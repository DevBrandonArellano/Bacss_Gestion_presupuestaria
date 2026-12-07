"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  CONFIGURABLE_CHANNELS,
  preferenceFieldName,
  type ConfigurableChannel,
  type PreferenceMatrixRow,
} from "@/lib/core/notifications/preference-matrix";
import { saveNotificationPreferencesAction, type ActionState } from "@/lib/data/notifications/actions";

const CHANNEL_LABEL: Record<ConfigurableChannel, string> = {
  INAPP: "En la app",
  EMAIL: "Por correo",
};

const initialState: ActionState = {};

export function PreferencesForm({ matrix }: { matrix: PreferenceMatrixRow[] }) {
  const [state, formAction, isPending] = useActionState(saveNotificationPreferencesAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="relative overflow-x-auto rounded-2xl p-1">
        <table className="w-full min-w-[480px] border-separate border-spacing-y-2 text-sm">
          <caption className="sr-only">Qué alertas recibir y por qué canal</caption>
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th scope="col" className="px-3 pb-1">
                Alerta
              </th>
              {CONFIGURABLE_CHANNELS.map((channel) => (
                <th key={channel} scope="col" className="w-28 px-3 pb-1 text-center">
                  {CHANNEL_LABEL[channel]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr key={row.alertType} className="neu-inset-sm [&>*:first-child]:rounded-l-2xl [&>*:last-child]:rounded-r-2xl">
                <th scope="row" className="px-3 py-3 text-left font-normal">
                  <span className="block font-bold">{row.label}</span>
                  <span className="block text-xs text-muted-foreground">{row.description}</span>
                </th>
                {CONFIGURABLE_CHANNELS.map((channel) => (
                  <td key={channel} className="px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      name={preferenceFieldName(channel, row.alertType)}
                      defaultChecked={row.channels[channel]}
                      aria-label={`${row.label}: ${CHANNEL_LABEL[channel].toLowerCase()}`}
                      className="size-5 cursor-pointer rounded-md accent-primary"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? "Guardando..." : "Guardar preferencias"}
        </Button>
        <p role="status" className="text-sm">
          {state.success ? <span className="text-status-good">Preferencias guardadas.</span> : null}
          {state.error ? <span className="text-destructive">{state.error}</span> : null}
        </p>
      </div>
    </form>
  );
}
