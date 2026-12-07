"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCategoryAction, type CategoryActionState } from "@/lib/data/categories/actions";
import { useI18n } from "@/components/i18n/i18n-provider";

interface CreateCategoryFormProps {
  parentCategoryId?: string | null;
  kind: "EXPENSE" | "INCOME";
}

const initialState: CategoryActionState = {};

export function CreateCategoryForm({ parentCategoryId = null, kind }: CreateCategoryFormProps) {
  const [state, formAction, isPending] = useActionState(createCategoryAction, initialState);
  const { d } = useI18n();
  const t = d.catalog.categories;

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="kind" value={kind} />
      {parentCategoryId ? <input type="hidden" name="parentCategoryId" value={parentCategoryId} /> : null}
      <Input
        name="name"
        placeholder={parentCategoryId ? t.newSubcategory : t.newCategory}
        className="h-9 max-w-[220px]"
        required
      />
      <Button type="submit" size="sm" variant="outline" disabled={isPending}>
        <Plus aria-hidden />
        {isPending ? t.adding : t.add}
      </Button>
      {state.error ? <span className="text-xs text-destructive">{state.error}</span> : null}
    </form>
  );
}
