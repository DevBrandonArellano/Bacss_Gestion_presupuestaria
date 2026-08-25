"use client";

// A diferencia de app/error.tsx (que solo cubre lo que renderiza dentro del
// layout raíz), este boundary se activa cuando el propio layout raíz falla
// — que es exactamente lo que pasa hoy si getCurrentUserContext() no puede
// conectar a la base de datos. Como reemplaza TODO el árbol, tiene que traer
// su propio <html>/<body> y no puede depender de nada que también pueda
// estar roto (ThemeProvider, fuentes, etc.) — por eso es HTML plano.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif" }}>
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
          <h1 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Algo salió mal</h1>
          <p style={{ maxWidth: "24rem", fontSize: "0.875rem", color: "#666" }}>
            No pudimos cargar la aplicación. Puede ser un problema temporal de conexión — intenta de nuevo.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              borderRadius: "0.5rem",
              border: "none",
              background: "#111",
              color: "#fff",
              padding: "0.5rem 1rem",
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
