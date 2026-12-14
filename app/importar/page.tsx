import { redirect } from "next/navigation";
import { FileUp, Tags, Trash2 } from "lucide-react";
import { CategoryRuleForm } from "@/components/import/category-rule-form";
import { ImportWizard } from "@/components/import/import-wizard";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { EmptyState } from "@/components/ui/empty-state";
import { MAX_IMPORT_ROWS } from "@/lib/core/import/limits";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { deleteCategoryRuleAction } from "@/lib/data/import/actions";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { categoryRuleRepository } from "@/lib/data/repositories/import-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

export default async function ImportPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canImport = can(context.role, "movements:write");
  const canEditRules = can(context.role, "catalog:write");
  const { d } = await getI18n();
  const t = d.importer;

  const [accounts, categories, rules] = await withOrgContext(context.organizationId, async (tx) => [
    await accountRepository.listOptions(tx, context.organizationId),
    await categoryRepository.listByOrganization(tx, context.organizationId),
    await categoryRuleRepository.list(tx, context.organizationId),
  ] as const);
  const categoryGroups = categories.map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind,
    subcategories: c.subcategories.map((s) => ({ id: s.id, name: s.name })),
  }));

  return (
    <PageContainer>
      <PageHeader
        title={t.title}
        description={interpolate(t.description, { max: MAX_IMPORT_ROWS })}
        icon={<FileUp />}
      />
      {!canImport ? (
        <ReadOnlyNotice role={context.role} permission="movements:write" />
      ) : accounts.length === 0 ? (
        <EmptyState icon={<FileUp />}>{t.needAccount}</EmptyState>
      ) : (
        <ImportWizard accounts={accounts} categories={categoryGroups} />
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.rulesTitle}</CardTitle>
            <CardDescription>
              {t.rulesDescription}
            </CardDescription>
          </div>
        </CardHeader>
        {canEditRules ? <CategoryRuleForm categories={categoryGroups} /> : null}
        {rules.length === 0 ? (
          <EmptyState icon={<Tags />}>{t.rulesEmpty}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2" aria-label={t.rulesTitle}>
            {rules.map((rule) => (
              <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 neu-inset-sm">
                <span className="text-sm">
                  «<strong>{rule.pattern}</strong>» → {rule.categoryName}{" "}
                  <span className="text-xs text-muted-foreground">({rule.kind === "EXPENSE" ? t.ruleExpense : t.ruleIncome})</span>
                </span>
                {canEditRules ? (
                  <ConfirmActionButton action={deleteCategoryRuleAction} id={rule.id} variant="ghost">
                    <Trash2 aria-hidden /> {t.delete}
                  </ConfirmActionButton>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </PageContainer>
  );
}
