import { redirect } from "next/navigation";
import { ArrowDownCircle, ArrowUpCircle, CornerDownRight, Tags } from "lucide-react";
import { CreateCategoryForm } from "@/components/categories/create-category-form";
import { DeactivateCategoryButton } from "@/components/categories/deactivate-category-button";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";

export default async function CategoriesPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "catalog:write");
  const { d } = await getI18n();
  const t = d.catalog.categories;

  const categories = await withOrgContext(context.organizationId, (tx) =>
    categoryRepository.listByOrganization(tx, context.organizationId),
  );
  const expenseCategories = categories.filter((c) => c.kind === "EXPENSE");
  const incomeCategories = categories.filter((c) => c.kind === "INCOME");

  return (
    <PageContainer>
      <PageHeader title={t.title} description={t.description} icon={<Tags />} />
      {canWrite ? null : <ReadOnlyNotice role={context.role} permission="catalog:write" />}

      {/* Cada <section> tiene un único heading ("Gastos" / "Ingresos"): el E2E ubica la sección por él. */}
      <section className="flex flex-col gap-5 rounded-3xl p-5 neu-raised sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBubble size="sm" color="var(--color-chart-2)">
              <ArrowUpCircle />
            </IconBubble>
            <h2 className="text-lg font-bold tracking-tight">{t.expenses}</h2>
          </div>
          {canWrite ? <CreateCategoryForm kind="EXPENSE" /> : null}
        </div>
        {expenseCategories.length === 0 ? (
          <EmptyState icon={<Tags />}>{t.emptyExpense}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {expenseCategories.map((category) => (
              <li key={category.id} className="rounded-2xl p-4 neu-inset-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">{category.name}</span>
                  {canWrite ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <CreateCategoryForm kind="EXPENSE" parentCategoryId={category.id} />
                      <DeactivateCategoryButton categoryId={category.id} />
                    </div>
                  ) : null}
                </div>
                {category.subcategories.length > 0 ? (
                  <ul className="mt-3 flex flex-col gap-1.5 pl-2">
                    {category.subcategories.map((sub) => (
                      <li key={sub.id} className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <CornerDownRight className="size-3.5" aria-hidden />
                          <span className="text-foreground">{sub.name}</span>
                        </span>
                        {canWrite ? <DeactivateCategoryButton categoryId={sub.id} /> : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="ingresos" className="scroll-mt-24 flex flex-col gap-5 rounded-3xl p-5 neu-raised sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBubble size="sm" color="var(--color-status-good)">
              <ArrowDownCircle />
            </IconBubble>
            <h2 className="text-lg font-bold tracking-tight">{t.incomes}</h2>
          </div>
          {canWrite ? <CreateCategoryForm kind="INCOME" /> : null}
        </div>
        {incomeCategories.length === 0 ? (
          <EmptyState icon={<Tags />}>{t.emptyIncome}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {incomeCategories.map((category) => (
              <li key={category.id} className="flex items-center justify-between rounded-2xl p-4 neu-inset-sm">
                <span className="font-bold">{category.name}</span>
                {canWrite ? <DeactivateCategoryButton categoryId={category.id} /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageContainer>
  );
}
