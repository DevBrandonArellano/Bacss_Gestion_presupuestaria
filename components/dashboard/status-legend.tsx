const STATUS_ITEMS = [
  { status: "NORMAL", label: "Normal", colorVar: "var(--color-status-good)" },
  { status: "ATTENTION", label: "Atención", colorVar: "var(--color-status-warning)" },
  { status: "RISK", label: "Riesgo", colorVar: "var(--color-status-serious)" },
  { status: "EXCEEDED", label: "Excedido", colorVar: "var(--color-status-critical)" },
];

export function StatusLegend() {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      {STATUS_ITEMS.map((item) => (
        <span key={item.status} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: item.colorVar }} aria-hidden />
          {item.label}
        </span>
      ))}
    </div>
  );
}
