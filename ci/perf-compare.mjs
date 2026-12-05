#!/usr/bin/env node
/**
 * Compuerta de rendimiento de GitLab CI: compara el p95 de cada operación de
 * `data-layer.json` (salida de perf/bench/data-layer.ts, agente A1) contra un baseline.
 *
 *   node ci/perf-compare.mjs <baseline/data-layer.json> <actual/data-layer.json>
 *
 * Env:
 *   PERF_P95_MAX_REGRESSION_PCT  % de regresión tolerado en p95 (default 20).
 *   PERF_P95_MIN_DELTA_MS        ruido absoluto ignorado en ms (default 5): una op solo
 *                                falla si supera AMBOS umbrales.
 *   PERF_REPORT                  ruta del reporte JSON (default perf-compare.json).
 *
 * TODO(A1/A6): los defaults deben coincidir con docs/platform/BASELINE.md §Umbrales
 * (todavía no existe). Cuando exista, fijar las variables en .gitlab-ci.yml con esos
 * valores. Ojo: el baseline debe tomarse en el mismo tipo de runner (perf/README.md).
 *
 * Sale con código 1 si alguna operación regresa más allá del umbral, si una operación
 * del baseline desaparece o si la corrida actual tiene errores.
 */
import { readFileSync, writeFileSync } from "node:fs";

const [baselinePath, currentPath] = process.argv.slice(2);
if (!baselinePath || !currentPath) {
  console.error("Uso: node ci/perf-compare.mjs <baseline.json> <actual.json>");
  process.exit(2);
}

const maxPct = Number(process.env.PERF_P95_MAX_REGRESSION_PCT ?? 20);
const minDelta = Number(process.env.PERF_P95_MIN_DELTA_MS ?? 5);
const reportPath = process.env.PERF_REPORT ?? "perf-compare.json";

const load = (p) => {
  const json = JSON.parse(readFileSync(p, "utf8"));
  if (!Array.isArray(json.results)) throw new Error(`${p}: falta el arreglo "results"`);
  return new Map(json.results.map((r) => [r.op, r]));
};

const baseline = load(baselinePath);
const current = load(currentPath);
const rows = [];
let failed = false;

for (const [op, base] of baseline) {
  const cur = current.get(op);
  if (!cur) {
    rows.push({ op, status: "MISSING", baseP95: base.p95 });
    failed = true;
    continue;
  }
  const delta = cur.p95 - base.p95;
  const pct = base.p95 > 0 ? (delta / base.p95) * 100 : 0;
  const regressed = pct > maxPct && delta > minDelta;
  const errored = (cur.errors ?? 0) > 0;
  const status = errored ? "ERRORS" : regressed ? "REGRESSION" : "ok";
  if (status !== "ok") failed = true;
  rows.push({ op, status, baseP95: base.p95, p95: cur.p95, deltaMs: +delta.toFixed(2), deltaPct: +pct.toFixed(1), errors: cur.errors ?? 0 });
}
for (const op of current.keys()) {
  if (!baseline.has(op)) rows.push({ op, status: "NEW", p95: current.get(op).p95 });
}

console.log(`Umbral: p95 +${maxPct}% y +${minDelta} ms sobre ${baselinePath}`);
for (const r of rows) {
  console.log(
    `${r.status.padEnd(10)} ${r.op.padEnd(48)} base=${r.baseP95 ?? "-"}ms actual=${r.p95 ?? "-"}ms` +
      (r.deltaPct !== undefined ? ` (${r.deltaMs >= 0 ? "+" : ""}${r.deltaMs}ms, ${r.deltaPct}%)` : ""),
  );
}
writeFileSync(reportPath, JSON.stringify({ maxPct, minDelta, baselinePath, currentPath, failed, rows }, null, 2));
process.exit(failed ? 1 : 0);
