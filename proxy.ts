import { NextResponse, type NextRequest } from "next/server";
import { buildContentSecurityPolicy, createNonce } from "@/lib/core/security/csp";
import { auth } from "@/lib/data/auth/auth";

const PUBLIC_PATHS = ["/login", "/registro"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname.startsWith(path));
}

/** Aplica la CSP a la respuesta (también a las redirecciones). */
function withCsp(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function proxy(request: NextRequest) {
  // CSP con nonce por pedido: Next.js lee el nonce del header de la *petición*
  // y lo pone en sus scripts; el layout lo pasa a next-themes (x-nonce).
  const nonce = createNonce();
  const isHttps = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const csp = buildContentSecurityPolicy({ nonce, isDev: process.env.NODE_ENV === "development", isHttps });

  // Validación real de la sesión (firma de la cookie + vigencia), no solo
  // "existe una cookie": una cookie falsificada o expirada no pasa. Proxy corre
  // en el runtime de Node en Next.js 16, así que puede usar Better Auth/Prisma.
  const session = await auth.api.getSession({ headers: request.headers });
  const { pathname } = request.nextUrl;

  if (!session && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Un enlace de invitación abierto sin sesión vuelve a la invitación tras entrar.
    url.search = pathname.startsWith("/invitacion/") ? `?next=${encodeURIComponent(pathname)}` : "";
    return withCsp(NextResponse.redirect(url), csp);
  }

  if (session && isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return withCsp(NextResponse.redirect(url), csp);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  return withCsp(NextResponse.next({ request: { headers: requestHeaders } }), csp);
}

export const config = {
  // `api` queda afuera: /api/auth/* son los endpoints de Better Auth (el enlace
  // de confirmación llega sin sesión) y /api/cron/* se autentica con su propio
  // header, nunca con cookies de sesión — ver app/api/cron/alerts/route.ts.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
