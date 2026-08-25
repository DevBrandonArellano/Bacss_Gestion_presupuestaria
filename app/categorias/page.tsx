import { redirect } from "next/navigation";
import { CreateCategoryForm } from "@/components/categories/create-category-form";
import { DeactivateCategoryButton } from "@/components/categories/deactivate-category-button";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export default async function CategoriesPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const categories = await withOrgContext(context.organizationId, (tx) =>
    categoryRepository.listByOrganization(tx, context.organizationId),
  );
  const expenseCategories = categories.filter((c) => c.kind === "EXPENSE");
  const incomeCategories = categories.filter((c) => c.kind === "INCOME");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold">Categorías</h1>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Gastos</h2>
          <CreateCategoryForm kind="EXPENSE" />
        </div>
        <ul className="flex flex-col gap-3">
          {expenseCategories.map((category) => (
            <li key={category.id} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <span className="font-medium">{category.name}</span>
                <div className="flex items-center gap-2">
                  <CreateCategoryForm kind="EXPENSE" parentCategoryId={category.id} />
                  <DeactivateCategoryButton categoryId={category.id} />
                </div>
              </div>
              {category.subcategories.length > 0 ? (
                <ul className="mt-2 flex flex-col gap-1.5 border-l border-border pl-4">
                  {category.subcategories.map((sub) => (
                    <li key={sub.id} className="flex items-center justify-between text-sm">
                      <span>{sub.name}</span>
                      <DeactivateCategoryButton categoryId={sub.id} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Ingresos</h2>
          <CreateCategoryForm kind="INCOME" />
        </div>
        <ul className="flex flex-col gap-3">
          {incomeCategories.map((category) => (
            <li key={category.id} className="flex items-center justify-between rounded-lg border border-border p-3">
              <span className="font-medium">{category.name}</span>
              <DeactivateCategoryButton categoryId={category.id} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
