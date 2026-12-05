import { redirect } from "next/navigation";
import { AlertsPanel } from "@/components/dashboard/alerts-panel";
import { BudgetVsSpentChart } from "@/components/dashboard/budget-vs-spent-chart";
import { CategoryDistributionChart } from "@/components/dashboard/category-distribution-chart";
import { RecommendationsPanel } from "@/components/dashboard/recommendations-panel";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusLegend } from "@/components/dashboard/status-legend";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/data/auth/actions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { getDashboardSummary } from "@/lib/data/repositories/dashboard-repository";
import { computeBudgetAlerts, computeBudgetRecommendations } from "@/lib/data/repositories/insights-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { displayPercent } from "@/lib/core/percent";

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function DashboardPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const summary = await withOrgContext(context.organizationId, (tx) =>
    getDashboardSummary(tx, context.organizationId),
  );

  const alerts = computeBudgetAlerts(summary);
  const recommendations = computeBudgetRecommendations(summary);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">{context.email}</p>
        </div>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            Cerrar sesión
          </Button>
        </form>
      </div>

      {!summary.budget ? (
        <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
          No hay un presupuesto activo para el período actual.{" "}
          <a href="/presupuestos" className="font-medium text-primary underline-offset-4 hover:underline">
            Crea uno
          </a>{" "}
          para ver tu resumen financiero.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <StatCard label="Ingresos" value={formatMoney(summary.totalIncome)} />
            <StatCard label="Gastos" value={formatMoney(summary.totalSpent)} />
            <StatCard label="Disponible" value={formatMoney(summary.totalAvailable)} />
            <StatCard label="Presupuesto utilizado" value={`${displayPercent(summary.percentBudgetUsed)}%`} />
            <StatCard
              label="Categoría en mayor riesgo"
              value={summary.riskiestCategory?.categoryName ?? "—"}
              hint={summary.riskiestCategory ? `${displayPercent(summary.riskiestCategory.percentUsed)}% utilizado` : undefined}
            />
            <StatCard
              label="Mayor ahorro"
              value={summary.mostSavedCategory?.categoryName ?? "—"}
              hint={summary.mostSavedCategory ? `${displayPercent(summary.mostSavedCategory.percentUsed)}% utilizado` : undefined}
            />
          </div>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-medium">Presupuesto vs. gasto</h2>
            <BudgetVsSpentChart
              data={summary.categories.map((c) => ({
                categoryName: c.categoryName,
                budgeted: c.budgeted,
                spent: c.spent,
              }))}
            />
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-medium">Gastos por categoría</h2>
            <CategoryDistributionChart
              data={summary.categories.map((c) => ({
                categoryName: c.categoryName,
                spent: c.spent,
                status: c.status,
              }))}
            />
            <StatusLegend />
          </section>

          <AlertsPanel alerts={alerts} />

          <RecommendationsPanel recommendations={recommendations} />
        </>
      )}
    </div>
  );
}
