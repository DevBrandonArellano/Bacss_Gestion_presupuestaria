"use client";

import { common } from "@/lib/i18n/messages/common";
import { matchLocale } from "@/lib/i18n/locales";

// A diferencia de app/error.tsx (que solo cubre lo que renderiza dentro del
// layout raíz), este boundary se activa cuando el propio layout raíz falla
// — que es exactamente lo que pasa hoy si getCurrentUserContext() no puede
// conectar a la base de datos. Como reemplaza TODO el árbol, tiene que traer
// su propio <html>/<body> y no puede depender de nada que también pueda
// estar roto (ThemeProvider, fuentes, etc.) — por eso es HTML plano.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Sin proveedor de idioma (el layout falló): el del navegador; la cookie es httpOnly.
  const locale = matchLocale(typeof navigator === "undefined" ? null : navigator.languages.join(","));
  const t = common[locale].system;
  return (
    <html lang={locale}>
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#e6ebf2", color: "#1f2a3d" }}>
        <div
          style={{
            display: "flex",
            minHeight: "100vh",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1rem",
            padding: "2rem",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "1.25rem", fontWeight: 600 }}>{t.errorTitle}</h1>
          <p style={{ maxWidth: "24rem", fontSize: "0.875rem", color: "#556178" }}>
            {t.globalErrorText}
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              borderRadius: "0.875rem",
              border: "none",
              background: "#5b5bd6",
              color: "#fff",
              padding: "0.625rem 1.25rem",
              boxShadow: "5px 5px 12px #b8c2d3, -5px -5px 12px #ffffff",
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            {t.retry}
          </button>
        </div>
      </body>
    </html>
  );
}
