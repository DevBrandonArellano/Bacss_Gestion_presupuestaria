"use client";

import { createContext, useActionState, useContext, useState, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/data/action-result";
import { interpolate } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";

type Mode = "view" | "edit" | "confirm-delete";

interface EditableItemContextValue {
  /** Lo llama el formulario de edición al guardar con éxito. */
  close: () => void;
}

const EditableItemContext = createContext<EditableItemContextValue | null>(null);

/** Para formularios de edición fuera de una fila: `close` se llama al guardar con éxito. */
export const EditableItemProvider = EditableItemContext.Provider;

export function useEditableItem(): EditableItemContextValue {
  return useContext(EditableItemContext) ?? { close: () => {} };
}

interface EditableItemProps {
  /** Contenido de la fila en modo lectura. */
  children: ReactNode;
  /** Formulario de edición (usa `useEditableItem().close` al guardar). Sin él no hay botón Editar. */
  edit?: ReactNode;
  id: string;
  deleteAction: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  /** Texto de la confirmación (paso 2). */
  deleteConfirm: string;
  /** Nombre accesible del ítem, para los botones ("Editar Almuerzo"). */
  itemLabel: string;
  /** Clases del <li>; si se pasan, reemplazan el estilo hundido del modo edición. */
  className?: string;
  /** Alineación vertical de los botones respecto al contenido. */
  actionsAlign?: "center" | "start";
  /** Sin permiso para cambiar: solo la fila, sin Editar ni Eliminar. */
  readOnly?: boolean;
}

/**
 * Fila de lista con edición en línea y borrado en dos pasos (nunca se borra
 * con un solo clic). Renderiza un <li>: los E2E ubican las filas por `li`.
 */
export function EditableItem({
  children,
  edit,
  id,
  deleteAction,
  deleteConfirm,
  itemLabel,
  className,
  actionsAlign = "center",
  readOnly = false,
}: EditableItemProps) {
  const [mode, setMode] = useState<Mode>("view");
  const [deleteState, formAction, isDeleting] = useActionState(deleteAction, {});
  const { d } = useI18n();

  if (readOnly) {
    return <li className={cn("rounded-2xl p-1", className)}>{children}</li>;
  }

  return (
    <li
      data-editing={mode !== "view"}
      className={cn(
        "flex flex-col gap-3 rounded-2xl p-1 transition-shadow",
        mode !== "view" && !className && "neu-inset-sm p-3",
        className,
      )}
    >
      <div className={cn("flex gap-2", actionsAlign === "start" ? "items-start" : "items-center")}>
        <div className="min-w-0 flex-1">{children}</div>
        {mode === "view" ? (
          <div className="flex shrink-0 items-center gap-1">
            {edit ? (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={interpolate(d.common.editItem, { label: itemLabel })}
                onClick={() => setMode("edit")}
              >
                <Pencil aria-hidden />
              </Button>
            ) : null}
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={interpolate(d.common.deleteItem, { label: itemLabel })}
              onClick={() => setMode("confirm-delete")}
              className="hover:text-destructive"
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>

      {mode === "edit" && edit ? (
        <EditableItemContext.Provider value={{ close: () => setMode("view") }}>
          <div className="flex flex-col gap-2">
            {edit}
            <Button type="button" size="sm" variant="ghost" className="w-fit" onClick={() => setMode("view")}>
              {d.common.cancelEdit}
            </Button>
          </div>
        </EditableItemContext.Provider>
      ) : null}

      {mode === "confirm-delete" ? (
        <form action={formAction} className="flex flex-col gap-2 px-2 pb-1">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-muted-foreground">{deleteConfirm}</p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="destructive" disabled={isDeleting}>
              {isDeleting ? d.common.deleting : d.common.yesDelete}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setMode("view")} disabled={isDeleting}>
              {d.common.cancel}
            </Button>
          </div>
          {deleteState.error ? <p className="text-sm text-destructive">{deleteState.error}</p> : null}
        </form>
      ) : null}
    </li>
  );
}
