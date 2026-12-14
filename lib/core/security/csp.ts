/** Nonce por pedido para la CSP (Next.js lo aplica a sus propios scripts). */
export function createNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

/**
 * Content-Security-Policy de la app (guía de Next.js "Content Security Policy",
 * variante con nonce). Los scripts exigen el nonce (sin 'unsafe-inline'). Los
 * estilos permiten 'unsafe-inline': Recharts, next-themes y React inyectan
 * `<style>` y atributos `style` sin nonce (verificado en el navegador), y un
 * estilo inyectado no ejecuta código. Un nonce en `style-src` anularía
 * 'unsafe-inline', por eso no se usa ahí.
 */
export function buildContentSecurityPolicy({ nonce, isDev, isHttps }: { nonce: string; isDev: boolean; isHttps: boolean }): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isHttps ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}
