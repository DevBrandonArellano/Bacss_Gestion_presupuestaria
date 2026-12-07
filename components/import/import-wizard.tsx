"use client";

import { startTransition, useActionState, useMemo, useState, type FormEvent } from "react";
import { FileUp } from "lucide-react";
import { CategoryOptions, type CategoryOptionGroup } from "@/components/import/category-options";
import { Button } from "@/components/ui/button";
import { FormHeading } from "@/components/ui/form-heading";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { parseCsv } from "@/lib/core/import/csv";
import { MAX_IMPORT_BYTES } from "@/lib/core/import/limits";
import { guessMapping } from "@/lib/core/import/preview";
import { parseDateOnly } from "@/lib/core/import/values";
import { commitImportAction, previewImportAction, type CommitState, type PreviewState } from "@/lib/data/import/actions";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ImportWizardProps {
  accounts: { id: string; name: string }[];
  categories: CategoryOptionGroup[];
}

const STATUS_LABEL = { OK: "Se importa", DUPLICATE: "Duplicado", ERROR: "Error" } as const;

export function ImportWizard({ accounts, categories }: ImportWizardProps) {
  const [preview, previewAction, isPreviewing] = useActionState(previewImportAction, {} as PreviewState);
  const [commit, commitAction, isCommitting] = useActionState(commitImportAction, {} as CommitState);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [mapping, setMapping] = useState({ date: "", description: "", amount: "" });
  const [hasHeader, setHasHeader] = useState(true);
  const [signMode, setSignMode] = useState<"SIGNED" | "ALL_EXPENSES">("SIGNED");
  const [previewedConfig, setPreviewedConfig] = useState<string | null>(null);

  const firstRow = useMemo(() => (text ? (parseCsv(text)[0] ?? []) : []), [text]);
  const columns = firstRow.map((value, index) => (hasHeader ? value || `Columna ${index + 1}` : `Columna ${index + 1} (${value})`));
  const config = JSON.stringify({ text: text.length, fileName, mapping, hasHeader, signMode });
  const previewIsCurrent = previewedConfig === config && preview.rows !== undefined;
  const hasExpenses = preview.rows?.some((row) => row.status === "OK" && row.kind === "EXPENSE");
  const hasIncomes = preview.rows?.some((row) => row.status === "OK" && row.kind === "INCOME");

  // Se envía a mano (no con `action`/`formAction`): React 19 reinicia el formulario tras una
  // acción, y eso devolvería las columnas elegidas a "Elegir…" en el DOM — y FormData lee el DOM.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const formData = new FormData(event.currentTarget);
    if (submitter?.value === "commit") {
      startTransition(() => commitAction(formData));
    } else {
      setPreviewedConfig(config);
      startTransition(() => previewAction(formData));
    }
  }

  async function onFile(file: File | undefined) {
    setFileError(null);
    setPreviewedConfig(null);
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setFileError(`El archivo supera el máximo de ${MAX_IMPORT_BYTES / 1000} KB.`);
      return;
    }
    const content = await file.text();
    const rows = parseCsv(content);
    const guessed = guessMapping(rows[0] ?? []);
    const looksLikeHeader = rows[0] ? !rows[0].some((cell) => parseDateOnly(cell) !== null) : true;
    setText(content);
    setFileName(file.name);
    setHasHeader(looksLikeHeader);
    setMapping({
      date: guessed.date === null ? "" : String(guessed.date),
      description: guessed.description === null ? "" : String(guessed.description),
      amount: guessed.amount === null ? "" : String(guessed.amount),
    });
  }

  if (commit.success && commit.result) {
    return (
      <div role="status" className="flex flex-col gap-3 rounded-3xl p-6 neu-raised">
        <p className="text-lg font-extrabold">Importación completa</p>
        <p className="text-sm text-muted-foreground">
          Se importaron {commit.result.imported} movimientos. Se omitieron {commit.result.duplicates} duplicados y{" "}
          {commit.result.errors} filas con errores.
        </p>
        <Button type="button" className="w-fit" onClick={() => window.location.reload()}>
          Importar otro archivo
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 rounded-3xl p-5 neu-raised sm:p-6">
      <FormHeading
        icon={<FileUp />}
        title="Importar extracto bancario"
        description="Sube un CSV de tu banco: revisas cada fila antes de que se registre."
      />
      <input type="hidden" name="text" value={text} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-2 lg:col-span-2">
          <Label htmlFor="file">Archivo CSV</Label>
          <input
            id="file"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => onFile(event.target.files?.[0])}
            className="rounded-2xl p-2.5 text-sm neu-inset-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-1.5 file:text-sm file:font-semibold file:text-primary-foreground"
          />
          {fileError ? <p className="text-sm text-destructive">{fileError}</p> : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="accountId">Cuenta del extracto</Label>
          <NativeSelect id="accountId" name="accountId">
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {text ? (
        <fieldset className="grid grid-cols-1 gap-4 rounded-2xl p-4 neu-inset-sm sm:grid-cols-2 lg:grid-cols-4">
          <legend className="sr-only">Columnas del archivo</legend>
          {(
            [
              ["date", "dateColumn", "Columna de fecha"],
              ["description", "descriptionColumn", "Columna de descripción"],
              ["amount", "amountColumn", "Columna de monto"],
            ] as const
          ).map(([key, name, label]) => (
            <div key={key} className="flex flex-col gap-2">
              <Label htmlFor={name}>{label}</Label>
              <NativeSelect
                id={name}
                name={name}
                value={mapping[key]}
                onChange={(event) => setMapping((current) => ({ ...current, [key]: event.target.value }))}
              >
                <option value="">Elegir…</option>
                {columns.map((columnName, index) => (
                  <option key={index} value={index}>
                    {columnName}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ))}
          <div className="flex flex-col gap-2">
            <Label htmlFor="signMode">Montos</Label>
            <NativeSelect
              id="signMode"
              name="signMode"
              value={signMode}
              onChange={(event) => setSignMode(event.target.value as "SIGNED" | "ALL_EXPENSES")}
            >
              <option value="SIGNED">Negativo = gasto, positivo = ingreso</option>
              <option value="ALL_EXPENSES">Todos son gastos</option>
            </NativeSelect>
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-4">
            <input
              type="checkbox"
              name="hasHeader"
              checked={hasHeader}
              onChange={(event) => setHasHeader(event.target.checked)}
              className="size-4 accent-primary"
            />
            La primera fila es el encabezado
          </label>
        </fieldset>
      ) : (
        <input type="hidden" name="signMode" value={signMode} />
      )}

      {preview.error ? <p className="text-sm text-destructive">{preview.error}</p> : null}
      <Button
        type="submit"
        value="preview"
        disabled={!text || isPreviewing}
        variant={previewIsCurrent ? "outline" : "default"}
        className="w-fit"
        size="lg"
      >
        {isPreviewing ? "Leyendo..." : previewIsCurrent ? "Actualizar vista previa" : "Ver vista previa"}
      </Button>

      {previewIsCurrent && preview.rows && preview.summary ? (
        <section className="flex flex-col gap-4" aria-label="Vista previa de la importación">
          <p className="text-sm" data-testid="import-summary">
            <strong>{preview.summary.ok}</strong> para importar · <strong>{preview.summary.duplicates}</strong> duplicados ·{" "}
            <strong>{preview.summary.errors}</strong> con errores
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {hasExpenses ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="defaultExpenseCategoryId">Categoría por defecto para gastos</Label>
                <NativeSelect id="defaultExpenseCategoryId" name="defaultExpenseCategoryId">
                  <CategoryOptions categories={categories} kind="EXPENSE" />
                </NativeSelect>
              </div>
            ) : null}
            {hasIncomes ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="defaultIncomeCategoryId">Categoría por defecto para ingresos</Label>
                <NativeSelect id="defaultIncomeCategoryId" name="defaultIncomeCategoryId">
                  <option value="">Sin categoría (crea una de ingreso)</option>
                  <CategoryOptions categories={categories} kind="INCOME" />
                </NativeSelect>
              </div>
            ) : null}
          </div>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-y-1.5 text-sm">
              <caption className="sr-only">Filas del archivo</caption>
              <thead>
                <tr className="text-left text-xs font-semibold text-muted-foreground">
                  <th className="px-3">Línea</th>
                  <th className="px-3">Fecha</th>
                  <th className="px-3">Descripción</th>
                  <th className="px-3 text-right">Monto</th>
                  <th className="px-3">Categoría</th>
                  <th className="px-3">Estado</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr
                    key={row.line}
                    data-status={row.status}
                    className={cn("neu-inset-sm [&>*:first-child]:rounded-l-xl [&>*:last-child]:rounded-r-xl", row.status !== "OK" && "opacity-70")}
                  >
                    <td className="px-3 py-2 tabular-nums">{row.line}</td>
                    <td className="px-3 py-2 tabular-nums">{row.date ?? "—"}</td>
                    <td className="max-w-[16rem] truncate px-3 py-2">{row.description || "—"}</td>
                    <td
                      className="px-3 py-2 text-right font-bold tabular-nums"
                      style={row.kind === "INCOME" ? { color: "var(--color-status-good)" } : undefined}
                    >
                      {row.amount === null ? "—" : `${row.kind === "INCOME" ? "+" : "−"}${formatMoney(row.amount)}`}
                    </td>
                    <td className="px-3 py-2">
                      {row.status === "OK" && row.kind ? (
                        <NativeSelect
                          name={`category:${row.line}`}
                          defaultValue={row.suggestedCategoryId ?? ""}
                          aria-label={`Categoría de la línea ${row.line}`}
                          className="h-9 min-w-40"
                        >
                          <option value="">Por defecto</option>
                          <CategoryOptions categories={categories} kind={row.kind} />
                        </NativeSelect>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      <span className="font-bold">{STATUS_LABEL[row.status]}</span>
                      {row.error ? <span className="block text-destructive">{row.error}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {commit.error ? (
            <p role="alert" className="text-sm text-destructive">
              {commit.error}
            </p>
          ) : null}
          <Button
            type="submit"
            value="commit"
            disabled={isCommitting || preview.summary.ok === 0}
            className="w-fit"
            size="lg"
          >
            {isCommitting ? "Importando..." : `Importar ${preview.summary.ok} movimientos`}
          </Button>
        </section>
      ) : null}
    </form>
  );
}
