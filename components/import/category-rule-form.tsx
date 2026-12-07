"use client";

import { useActionState, useEffect, useRef } from "react";
import { CategoryOptions, type CategoryOptionGroup } from "@/components/import/category-options";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createCategoryRuleAction, type ActionState } from "@/lib/data/import/actions";
import { useI18n } from "@/components/i18n/i18n-provider";

const initialState: ActionState = {};

export function CategoryRuleForm({ categories }: { categories: CategoryOptionGroup[] }) {
  const [state, formAction, isPending] = useActionState(createCategoryRuleAction, initialState);
  const { d } = useI18n();
  const t = d.importer.ruleForm;
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="flex flex-col gap-2">
        <Label htmlFor="pattern">{t.pattern}</Label>
        <Input id="pattern" name="pattern" placeholder="netflix" maxLength={100} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ruleCategoryId">{t.category}</Label>
        <NativeSelect id="ruleCategoryId" name="categoryId" required>
          <optgroup label={t.expenses}>
            <CategoryOptions categories={categories} kind="EXPENSE" />
          </optgroup>
          <optgroup label={t.incomes}>
            <CategoryOptions categories={categories} kind="INCOME" />
          </optgroup>
        </NativeSelect>
      </div>
      <Button type="submit" disabled={isPending} size="lg">
        {isPending ? d.common.saving : t.submit}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
    </form>
  );
}
