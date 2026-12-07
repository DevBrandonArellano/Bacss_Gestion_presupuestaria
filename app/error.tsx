"use client";

import { useEffect } from "react";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconBubble } from "@/components/ui/icon-bubble";
import { useI18n } from "@/components/i18n/i18n-provider";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const t = useI18n().d.common.system;

  return (
    <div className="flex min-h-[70vh] flex-1 items-center justify-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-[2rem] p-10 text-center neu-raised">
        <IconBubble size="lg" color="var(--color-status-critical)">
          <CloudOff />
        </IconBubble>
        <h1 className="text-xl font-extrabold">{t.errorTitle}</h1>
        <p className="text-sm text-muted-foreground">
          {t.errorText}
        </p>
        <Button type="button" size="lg" onClick={reset}>
          {t.retry}
        </Button>
      </div>
    </div>
  );
}
