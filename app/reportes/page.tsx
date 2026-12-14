import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, FileBarChart } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { PrintButton } from "@/components/reports/print-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { parseReportFilters, reportQuery } from "@/lib/data/reports/filters";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { reportRepository } from "@/lib/data/repositories/report-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

const MOVEMENTS_SHOWN = 200;

export default async function ReportsPage({ searchParams }: PageProps<"/reportes">) {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const filters = parseReportFilters(await searchParams);
  const { d, f } = await getI18n();
  const t = d.reports;
  const money = (cents: number) => f.money(cents / 100);

  const [accounts, categories, { report, movements }] = await withOrgContext(context.organizationId, async (tx) => [
    await accountRepository.listOptions(tx, context.organizationId),
    await categoryRepository.listByOrganization(tx, context.organizationId),
    await reportRepository.build(tx, context.organizationId, filters),
  ] as const);
  const maxCategory = Math.max(1, ...report.byCategory.map((c) => c.cents));

  return (
    <PageContainer>
      <PageHeader title={t.title} description={interpolate(t.range, { from: filters.fromIso, to: filters.toIso })} icon={<FileBarChart />} />

      <form method="get" className="grid grid-cols-1 gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 lg:grid-cols-5 lg:items-end print:hidden">
        <div className="flex flex-col gap-2">
          <Label htmlFor="desde">{t.from}</Label>
          <Input id="desde" name="desde" type="date" defaultValue={filters.fromIso} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="hasta">{t.to}</Label>
          <Input id="hasta" name="hasta" type="date" defaultValue={filters.toIso} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="cuenta">{t.account}</Label>
          <NativeSelect id="cuenta" name="cuenta" defaultValue={filters.accountId ?? ""}>
            <option value="">{t.all}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="categoria">{t.category}</Label>
          <NativeSelect id="categoria" name="categoria" defaultValue={filters.categoryId ?? ""}>
            <option value="">{t.all}</option>
            {categories.flatMap((c) => [
              <option key={c.id} value={c.id}>
                {c.name}
              </option>,
              ...c.subcategories.map((s) => (
                <option key={s.id} value={s.id}>
                  {`  ↳ ${s.name}`}
                </option>
              )),
            ])}
          </NativeSelect>
        </div>
        <Button type="submit" size="lg">
          {t.submit}
        </Button>
      </form>
      {filters.noticeCode ? <p className="text-sm text-muted-foreground print:hidden">{t.notices[filters.noticeCode]}</p> : null}

      <div className="flex flex-wrap gap-3 print:hidden">
        <a href={`/reportes/export?${reportQuery(filters)}`} download className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Download aria-hidden /> {t.download}
        </a>
        <PrintButton />
      </div>

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label={t.totals}>
        {(
          [
            ["Ingresos", t.income, report.totals.incomeCents],
            ["Gastos", t.expenses, report.totals.expenseCents],
            ["Neto", t.net, report.totals.netCents],
          ] as const
        ).map(([id, label, cents]) => (
          <div key={id} className="flex flex-col gap-1 rounded-3xl p-5 neu-raised print:border print:shadow-none">
            <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-extrabold tabular-nums" data-testid={`report-total-${id}`}>
              {money(cents)}
            </dd>
          </div>
        ))}
      </dl>

      {report.totals.count === 0 ? (
        <EmptyState icon={<FileBarChart />}>{t.empty}</EmptyState>
      ) : (
        <>
          <Card className="print:break-inside-avoid">
            <CardHeader>
              <CardTitle>{t.byCategory}</CardTitle>
            </CardHeader>
            <ul className="flex flex-col gap-3" aria-label={t.byCategoryList}>
              {report.byCategory.map((c) => (
                <li key={`${c.kind}-${c.categoryId}`} className="flex flex-col gap-1">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-semibold">
                      {c.name} <span className="text-xs font-normal text-muted-foreground">({c.kind === "EXPENSE" ? t.expense : t.incomeOne})</span>
                    </span>
                    <span className="tabular-nums">
                      {money(c.cents)} · {f.number(Math.round(c.share))} %
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full neu-inset-sm">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, (c.cents / maxCategory) * 100)}%`,
                        background: c.kind === "INCOME" ? "var(--color-status-good)" : "var(--color-primary)",
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="print:break-inside-avoid">
            <CardHeader>
              <CardTitle>{t.monthly}</CardTitle>
            </CardHeader>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <caption className="sr-only">{t.monthly}</caption>
                <thead>
                  <tr className="text-left text-xs font-semibold text-muted-foreground">
                    <th className="py-2">{t.month}</th>
                    <th className="py-2 text-right">{t.income}</th>
                    <th className="py-2 text-right">{t.expenses}</th>
                    <th className="py-2 text-right">{t.net}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.monthly.map((m) => (
                    <tr key={m.month} className="border-t border-border/50">
                      <td className="py-2 capitalize">{f.monthYear(new Date(`${m.month}-01T00:00:00.000Z`))}</td>
                      <td className="py-2 text-right tabular-nums">{money(m.incomeCents)}</td>
                      <td className="py-2 text-right tabular-nums">{money(m.expenseCents)}</td>
                      <td className="py-2 text-right font-bold tabular-nums">{money(m.netCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-0.5">
                <CardTitle>{t.movements}</CardTitle>
                {movements.length > MOVEMENTS_SHOWN ? (
                  <CardDescription>
                    {interpolate(t.truncated, { shown: MOVEMENTS_SHOWN, total: movements.length })}
                  </CardDescription>
                ) : null}
              </div>
            </CardHeader>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <caption className="sr-only">{t.movementsCaption}</caption>
                <thead>
                  <tr className="text-left text-xs font-semibold text-muted-foreground">
                    <th className="py-2">{t.date}</th>
                    <th className="py-2">{t.description}</th>
                    <th className="py-2">{t.category}</th>
                    <th className="py-2">{t.account}</th>
                    <th className="py-2 text-right">{t.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.slice(0, MOVEMENTS_SHOWN).map((m, index) => (
                    <tr key={index} className="border-t border-border/50">
                      <td className="py-2 tabular-nums">{m.date.toISOString().slice(0, 10)}</td>
                      <td className="py-2">{m.description}</td>
                      <td className="py-2">
                        {m.categoryName}
                        {m.subcategoryName ? ` / ${m.subcategoryName}` : ""}
                      </td>
                      <td className="py-2">{m.accountName}</td>
                      <td
                        className="py-2 text-right font-bold tabular-nums"
                        style={m.kind === "INCOME" ? { color: "var(--color-status-good)" } : undefined}
                      >
                        {m.kind === "INCOME" ? "+" : "−"}
                        {money(m.amountCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
      <p className="hidden text-xs text-muted-foreground print:block">
        <Link href="/reportes">{d.shell.meta.title}</Link> · {interpolate(t.generated, { date: new Date().toISOString().slice(0, 10) })}
      </p>
    </PageContainer>
  );
}
