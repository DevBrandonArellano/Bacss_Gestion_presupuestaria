import Link from "next/link";
import { Compass } from "lucide-react";
import { IconBubble } from "@/components/ui/icon-bubble";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-1 items-center justify-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-[2rem] p-10 text-center neu-raised">
        <IconBubble size="lg">
          <Compass />
        </IconBubble>
        <h1 className="text-xl font-extrabold">Página no encontrada</h1>
        <p className="text-sm text-muted-foreground">La página que buscas no existe o fue movida.</p>
        <Link
          href="/"
          className="rounded-xl px-5 py-2.5 text-sm font-semibold text-primary-foreground neu-accent active:neu-accent-pressed"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
