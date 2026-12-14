import type { CSSProperties } from "react";

/** Tooltip de Recharts con el mismo relieve que el resto de la UI. */
export const NEU_TOOLTIP_STYLE: CSSProperties = {
  background: "var(--color-popover)",
  border: "none",
  borderRadius: 14,
  boxShadow: "6px 6px 14px var(--neu-dark), -6px -6px 14px var(--neu-light)",
  fontSize: 12,
  padding: "8px 12px",
};

export const NEU_TOOLTIP_LABEL_STYLE: CSSProperties = { color: "var(--color-foreground)", fontWeight: 700 };

export const AXIS_TICK = { fill: "var(--color-muted-foreground)", fontSize: 12 };
