import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarDays,
  ChevronRight,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  Trophy,
  Wallet,
} from "lucide-react";
import { AlertsPanel } from "@/components/dashboard/alerts-panel";
import { BudgetVsSpentChart } from "@/components/dashboard/budget-vs-spent-chart";
import { CategoryBreakdown } from "@/components/dashboard/category-breakdown";
import { CategoryDistributionChart } from "@/components/dashboard/category-distribution-chart";
import { RecommendationsPanel } from "@/components/dashboard/recommendations-panel";
import { StatCard } from "@/components/dashboard/stat-card";
import { STATUS_META } from "@/components/dashboard/status";
import { StatusLegend } from "@/components/dashboard/status-legend";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { GoalsWidget } from "@/components/goals/goals-widget";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { getDashboardSummary } from "@/lib/data/repositories/dashboard-repository";
import { computeBudgetAlerts, computeBudgetRecommendations } from "@/lib/data/repositories/insights-repository";
import { fromCents } from "@/lib/core/money";
import { displayPercent } from "@/lib/core/percent";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { goalRepository } from "@/lib/data/repositories/goal-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { todayDateOnly } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { interpolate, plural } from "@/lib/i18n/translate";

function usageColor(percent: number): string {
  if (percent >= 100) return STATUS_META.EXCEEDED.colorVar;
  if (percent >= 85) return STATUS_META.RISK.colorVar;
  if (percent >= 70) return STATUS_META.ATTENTION.colorVar;
  return STATUS_META.NORMAL.colorVar;
}

export default async function DashboardPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const [summary, accounts, goals] = await withOrgContext(context.organizationId, async (tx) => [
    await getDashboardSummary(tx, context.organizationId),
    await accountRepository.listWithBalances(tx, context.organizationId),
    await goalRepository.list(tx, context.organizationId, todayDateOnly()),
  ] as const);
  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const totalBalance = activeAccounts.reduce((sum, a) => sum + a.balance, 0);

  const alerts = computeBudgetAlerts(summary);
  const recommendations = computeBudgetRecommendations(summary);
  const elapsedPercent = summary.totalDays > 0 ? (summary.elapsedDays / summary.totalDays) * 100 : 0;
  const { d, f, locale } = await getI18n();
  const t = d.insights.dashboard;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title={t.title}
        description={t.description}
        icon={<LayoutDashboard />}
      />

      {activeAccounts.length > 0 ? (
        <Link
          href="/cuentas"
          className="group flex items-center gap-4 rounded-3xl p-5 neu-raised transition-shadow hover:neu-raised-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Landmark className="size-5 text-primary" aria-hidden />
          <div className="flex flex-1 flex-col">
            <span className="text-sm font-semibold text-muted-foreground">{t.accountsBalance}</span>
            <span className="text-xs text-muted-foreground">
              {plural(locale, t.activeAccounts, activeAccounts.length)}
            </span>
          </div>
          <span
            data-testid="dashboard-total-balance"
            className="text-2xl font-extrabold tabular-nums"
            style={totalBalance < 0 ? { color: "var(--color-status-critical)" } : undefined}
          >
            {f.money(fromCents(totalBalance))}
          </span>
          <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      ) : null}

      <GoalsWidget goals={goals} />

      {!summary.budget ? (
        <EmptyState icon={<PiggyBank />}>
          <p>
            {t.noBudgetBefore}{" "}
            <a href="/presupuestos" className="font-bold text-primary underline-offset-4 hover:underline">
              {t.noBudgetLink}
            </a>{" "}
            {t.noBudgetAfter}
          </p>
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-3xl p-5 neu-inset-sm sm:flex-row sm:items-center sm:gap-6">
            <div className="flex items-center gap-3">
              <CalendarDays className="size-5 text-primary" aria-hidden />
              <div className="flex flex-col">
                <span className="text-sm font-bold">{summary.budget.name}</span>
                <span className="text-xs text-muted-foreground">
                  {f.date(summary.budget.startDate)} – {f.date(summary.budget.endDate)}
                </span>
              </div>
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="h-2.5 overflow-hidden rounded-full neu-inset-sm" aria-hidden>
                <div className="h-full rounded-full neu-accent" style={{ width: `${Math.min(100, elapsedPercent)}%` }} />
              </div>
              <span className="text-xs text-muted-foreground">
                {interpolate(t.dayOf, { day: summary.elapsedDays, total: summary.totalDays, left: summary.remainingDays })}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label={t.income}
              value={f.money(summary.totalIncome)}
              icon={<ArrowDownCircle />}
              color="var(--color-status-good)"
            />
            <StatCard
              label={t.spent}
              value={f.money(summary.totalSpent)}
              icon={<ArrowUpCircle />}
              color="var(--color-chart-2)"
            />
            <StatCard label={t.available} value={f.money(summary.totalAvailable)} icon={<Wallet />} />
            <StatCard
              label={t.budgetUsed}
              value={`${displayPercent(summary.percentBudgetUsed)}%`}
              hint={interpolate(t.ofBudgeted, { amount: f.money(summary.totalBudgeted) })}
              progress={summary.percentBudgetUsed}
              color={usageColor(summary.percentBudgetUsed)}
            />
            <StatCard
              label={t.riskiest}
              value={summary.riskiestCategory?.categoryName ?? "—"}
              hint={summary.riskiestCategory ? interpolate(t.percentUsed, { percent: displayPercent(summary.riskiestCategory.percentUsed) }) : undefined}
              progress={summary.riskiestCategory?.percentUsed ?? 0}
              color={summary.riskiestCategory ? STATUS_META[summary.riskiestCategory.status].colorVar : undefined}
            />
            <StatCard
              label={t.mostSaved}
              value={summary.mostSavedCategory?.categoryName ?? "—"}
              hint={summary.mostSavedCategory ? interpolate(t.percentUsed, { percent: displayPercent(summary.mostSavedCategory.percentUsed) }) : undefined}
              icon={<Trophy />}
              color="var(--color-status-good)"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex flex-col gap-0.5">
                  <CardTitle>{t.vsTitle}</CardTitle>
                  <CardDescription>{t.vsDescription}</CardDescription>
                </div>
              </CardHeader>
              <BudgetVsSpentChart
                data={summary.categories.map((c) => ({
                  categoryName: c.categoryName,
                  budgeted: c.budgeted,
                  spent: c.spent,
                }))}
              />
            </Card>

            <Card>
              <CardHeader>
                <div className="flex flex-col gap-0.5">
                  <CardTitle>{t.byCategoryTitle}</CardTitle>
                  <CardDescription>{t.byCategoryDescription}</CardDescription>
                </div>
              </CardHeader>
              <CategoryDistributionChart
                data={summary.categories.map((c) => ({
                  categoryName: c.categoryName,
                  spent: c.spent,
                  status: c.status,
                }))}
              />
              <div className="mt-3">
                <StatusLegend />
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-0.5">
                <CardTitle>{t.detailTitle}</CardTitle>
                <CardDescription>{t.detailDescription}</CardDescription>
              </div>
            </CardHeader>
            <CategoryBreakdown categories={summary.categories} />
          </Card>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <AlertsPanel alerts={alerts} />
            <RecommendationsPanel recommendations={recommendations} canApply={can(context.role, "budgets:write")} />
          </div>
        </>
      )}
    </div>
  );
}
