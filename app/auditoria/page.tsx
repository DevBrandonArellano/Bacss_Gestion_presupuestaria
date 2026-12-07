import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { parseDateOnly } from "@/lib/core/import/values";
import { can } from "@/lib/core/permissions";
import { auditActionLabel, auditFieldLabel, AUDIT_ENTITY_LABELS } from "@/lib/data/audit-labels";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { auditRepository } from "@/lib/data/repositories/audit-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

const DATE_TIME = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" });
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function AuditPage({ searchParams }: PageProps<"/auditoria">) {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  if (!can(context.role, "audit:read")) {
    return (
      <PageContainer>
        <PageHeader title="Auditoría" icon={<ClipboardList />} />
        <ReadOnlyNotice role={context.role} permission="audit:read" />
      </PageContainer>
    );
  }

  const params = await searchParams;
  const entity = first(params.entidad);
  const actor = first(params.actor);
  const fromIso = first(params.desde);
  const toIso = first(params.hasta);
  const page = Math.max(1, Number.parseInt(first(params.pagina), 10) || 1);

  const [{ entries, hasMore }, options] = await withOrgContext(context.organizationId, async (tx) => [
    await auditRepository.list(tx, context.organizationId, {
      entityType: entity || null,
      actorUserId: actor || null,
      from: fromIso ? parseDateOnly(fromIso) : null,
      to: toIso ? parseDateOnly(toIso) : null,
      page,
    }),
    await auditRepository.filterOptions(tx, context.organizationId),
  ] as const);
  const pageHref = (target: number) => {
    const query = new URLSearchParams({ entidad: entity, actor, desde: fromIso, hasta: toIso, pagina: String(target) });
    return `/auditoria?${query.toString()}`;
  };

  return (
    <PageContainer>
      <PageHeader
        title="Auditoría"
        description={`Quién cambió qué y cuándo en ${context.organizationName}. Cada cambio queda registrado en la misma operación que lo hizo.`}
        icon={<ClipboardList />}
      />

      <form method="get" className="grid grid-cols-1 gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <div className="flex flex-col gap-2">
          <Label htmlFor="entidad">Entidad</Label>
          <NativeSelect id="entidad" name="entidad" defaultValue={entity}>
            <option value="">Todas</option>
            {options.entityTypes.map((type) => (
              <option key={type} value={type}>
                {AUDIT_ENTITY_LABELS[type] ?? type}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="actor">Persona</Label>
          <NativeSelect id="actor" name="actor" defaultValue={actor}>
            <option value="">Todas</option>
            {options.actors.map((a) => (
              <option key={a.userId} value={a.userId}>
                {a.email}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="desde">Desde</Label>
          <Input id="desde" name="desde" type="date" defaultValue={fromIso} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="hasta">Hasta</Label>
          <Input id="hasta" name="hasta" type="date" defaultValue={toIso} />
        </div>
        <Button type="submit" size="lg">
          Filtrar
        </Button>
      </form>

      {entries.length === 0 ? (
        <EmptyState icon={<ClipboardList />}>No hay cambios registrados con estos filtros.</EmptyState>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Registro de auditoría">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-2 rounded-2xl p-4 neu-raised-sm" data-action={entry.action}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {auditActionLabel(entry.action)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">({AUDIT_ENTITY_LABELS[entry.entityType] ?? entry.entityType})</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {entry.actorEmail} · <time dateTime={entry.createdAt.toISOString()}>{DATE_TIME.format(entry.createdAt)}</time>
                </p>
              </div>
              {entry.changes.length > 0 ? (
                <div className="relative overflow-x-auto">
                  <table className="w-full min-w-[420px] text-xs">
                    <caption className="sr-only">Cambios</caption>
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        <th className="py-1 pr-3 font-semibold">Campo</th>
                        <th className="py-1 pr-3 font-semibold">Antes</th>
                        <th className="py-1 font-semibold">Después</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entry.changes.map((change) => (
                        <tr key={change.field} className="border-t border-border/50 align-top">
                          <td className="py-1 pr-3" title={change.field}>{auditFieldLabel(change.field)}</td>
                          <td className="max-w-xs break-all py-1 pr-3 text-muted-foreground line-through decoration-1">{change.before ?? "—"}</td>
                          <td className="max-w-xs break-all py-1 font-semibold">{change.after ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      {page > 1 || hasMore ? (
        <nav aria-label="Páginas de la auditoría" className="flex gap-3">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "outline" })}>
              Más recientes
            </Link>
          ) : null}
          {hasMore ? (
            <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "outline" })}>
              Más antiguos
            </Link>
          ) : null}
        </nav>
      ) : null}
    </PageContainer>
  );
}
