import { Fragment, type ReactNode } from "react";

/**
 * Como `interpolate`, pero los valores pueden ser elementos (p. ej. un
 * `<strong>`): así cada idioma ordena la frase a su manera sin partirla en
 * trozos de traducción. Sirve en Server y Client Components.
 */
export function rich(template: string, values: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/g).map((part, index) => {
    const key = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={index}>{key !== undefined && key in values ? values[key] : part}</Fragment>;
  });
}
