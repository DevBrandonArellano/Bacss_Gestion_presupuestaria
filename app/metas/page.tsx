import { redirect } from "next/navigation";
import { Target } from "lucide-react";
import { GoalCard } from "@/components/goals/goal-card";
import { GoalForm } from "@/components/goals/goal-form";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { goalRepository } from "@/lib/data/repositories/goal-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { formatMoney, todayDateOnly } from "@/lib/format";

export default async function GoalsPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "goals:write");

  const goals = await withOrgContext(context.organizationId, (tx) =>
    goalRepository.list(tx, context.organizationId, todayDateOnly()),
  );
  const saved = goals.reduce((total, goal) => total + goal.currentAmount, 0);

  return (
    <PageContainer>
      <PageHeader
        title="Metas"
        description={
          goals.length > 0
            ? `Llevas ${formatMoney(saved)} ahorrados en ${goals.length} ${goals.length === 1 ? "meta" : "metas"}.`
            : "Ahorra con un objetivo: un fondo de emergencia, un viaje, una compra."
        }
        icon={<Target />}
      />
      {canWrite ? <GoalForm /> : <ReadOnlyNotice role={context.role} permission="goals:write" />}
      {goals.length === 0 ? (
        <EmptyState icon={<Target />}>Todavía no tienes metas. Crea la primera con el formulario de arriba.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2" aria-label="Lista de metas">
          {goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} />
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
