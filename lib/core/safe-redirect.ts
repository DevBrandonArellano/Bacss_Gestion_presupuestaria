/**
 * Destino tras iniciar sesión, solo si es una ruta interna: evita redirecciones
 * abiertas (`//otro.sitio`, `/\otro.sitio`, esquemas, saltos de línea).
 */
export function safeNextPath(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\") || /[\s\\]/.test(raw)) return "/";
  return raw;
}
