import Link from "next/link";
import { Compass } from "lucide-react";
import { IconBubble } from "@/components/ui/icon-bubble";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = (await getI18n()).d.common.system;
  return (
    <div className="flex min-h-[70vh] flex-1 items-center justify-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-[2rem] p-10 text-center neu-raised">
        <IconBubble size="lg">
          <Compass />
        </IconBubble>
        <h1 className="text-xl font-extrabold">{t.notFoundTitle}</h1>
        <p className="text-sm text-muted-foreground">{t.notFoundText}</p>
        <Link
          href="/"
          className="rounded-xl px-5 py-2.5 text-sm font-semibold text-primary-foreground neu-accent active:neu-accent-pressed"
        >
          {t.backHome}
        </Link>
      </div>
    </div>
  );
}
