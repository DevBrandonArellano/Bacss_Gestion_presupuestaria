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
import { todayDateOnly } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { interpolate, plural } from "@/lib/i18n/translate";

export default async function GoalsPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "goals:write");
  const { d, f, locale } = await getI18n();

  const goals = await withOrgContext(context.organizationId, (tx) =>
    goalRepository.list(tx, context.organizationId, todayDateOnly()),
  );
  const saved = goals.reduce((total, goal) => total + goal.currentAmount, 0);

  return (
    <PageContainer>
      <PageHeader
        title={d.goals.title}
        description={
          goals.length > 0
            ? interpolate(plural(locale, d.goals.summary, goals.length), { amount: f.money(saved) })
            : d.goals.intro
        }
        icon={<Target />}
      />
      {canWrite ? <GoalForm /> : <ReadOnlyNotice role={context.role} permission="goals:write" />}
      {goals.length === 0 ? (
        <EmptyState icon={<Target />}>{d.goals.empty}</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2" aria-label={d.goals.list}>
          {goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} />
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
