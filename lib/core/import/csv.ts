/**
 * Parser CSV mínimo (RFC 4180): comillas dobles, comillas escapadas (`""`),
 * separadores y saltos de línea dentro de campos entre comillas, CRLF y BOM.
 * Sin dependencias: el formato de los extractos bancarios es acotado.
 */

export type Delimiter = "," | ";" | "\t";

const CANDIDATES: Delimiter[] = [";", ",", "\t"];

/** El separador que aparece más veces, igual en las primeras líneas (fuera de comillas). */
export function detectDelimiter(text: string): Delimiter {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((line) => line.trim() !== "").slice(0, 10);
  let best: Delimiter = ",";
  let bestScore = -1;
  for (const delimiter of CANDIDATES) {
    const counts = lines.map((line) => countOutsideQuotes(line, delimiter));
    const consistent = counts.length > 0 && counts.every((count) => count === counts[0]) && counts[0] > 0;
    // Un campo entre comillas con salto de línea rompe la consistencia: entonces manda el encabezado.
    const score = consistent ? counts[0] * 10 : (counts[0] ?? 0);
    if (score > bestScore) {
      best = delimiter;
      bestScore = score;
    }
  }
  return best;
}

function countOutsideQuotes(line: string, delimiter: string): number {
  let count = 0;
  let quoted = false;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) count += 1;
  }
  return count;
}

export function parseCsv(text: string, delimiter: Delimiter = detectDelimiter(text)): string[][] {
  const source = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let wasQuoted = false;

  const endField = () => {
    row.push(wasQuoted ? field : field.trim());
    field = "";
    wasQuoted = false;
  };
  const endRow = () => {
    endField();
    if (row.some((value) => value !== "")) rows.push(row);
    row = [];
  };

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.trim() === "") {
      quoted = true;
      wasQuoted = true;
      field = "";
    } else if (char === delimiter) {
      endField();
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      endRow();
    } else if (!wasQuoted) {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) endRow();
  return rows;
}
