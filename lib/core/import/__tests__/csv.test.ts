import { describe, expect, it } from "vitest";
import { detectDelimiter, parseCsv } from "@/lib/core/import/csv";

describe("parseCsv", () => {
  it("separa filas y columnas, con CRLF y BOM", () => {
    expect(parseCsv("﻿a,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("respeta comillas: separadores, saltos de línea y comillas escapadas dentro del campo", () => {
    const text = 'fecha,descripcion,monto\n01/12/2026,"Super ""El Ahorro"", sucursal 3",-12.50\n02/12/2026,"Linea 1\nLinea 2",5';
    expect(parseCsv(text)).toEqual([
      ["fecha", "descripcion", "monto"],
      ["01/12/2026", 'Super "El Ahorro", sucursal 3', "-12.50"],
      ["02/12/2026", "Linea 1\nLinea 2", "5"],
    ]);
  });

  it("ignora líneas vacías y recorta espacios fuera de las comillas", () => {
    expect(parseCsv("a ; b\n\n  1 ;  2  \n", ";")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("detectDelimiter", () => {
  it("elige el separador más consistente entre ; , y tabulador", () => {
    expect(detectDelimiter("fecha;concepto;importe\n01/12/2026;Café, leche;-3,50")).toBe(";");
    expect(detectDelimiter("date,description,amount\n2026-12-01,Coffee,-3.50")).toBe(",");
    expect(detectDelimiter("fecha\tconcepto\timporte\n01/12/2026\tCafé\t-3,50")).toBe("\t");
  });
});
