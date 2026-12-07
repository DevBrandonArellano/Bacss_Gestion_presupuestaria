import { getI18n } from "@/lib/i18n/server";

export default async function Loading() {
  const t = (await getI18n()).d.common.system;
  return (
    <div className="flex min-h-[60vh] flex-1 items-center justify-center p-8" role="status" aria-label={t.loading}>
      <div className="flex size-20 items-center justify-center rounded-full neu-raised">
        <div className="size-10 animate-spin rounded-full border-4 border-transparent border-t-primary neu-inset-sm" />
      </div>
    </div>
  );
}
