"use client";

import { useEffect } from "react";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconBubble } from "@/components/ui/icon-bubble";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-1 items-center justify-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-[2rem] p-10 text-center neu-raised">
        <IconBubble size="lg" color="var(--color-status-critical)">
          <CloudOff />
        </IconBubble>
        <h1 className="text-xl font-extrabold">Algo salió mal</h1>
        <p className="text-sm text-muted-foreground">
          No pudimos completar esta acción. Puede ser un problema temporal de conexión — intenta de nuevo.
        </p>
        <Button type="button" size="lg" onClick={reset}>
          Reintentar
        </Button>
      </div>
    </div>
  );
}
