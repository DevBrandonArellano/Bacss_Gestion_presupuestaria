import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/data/auth/auth";

const PUBLIC_PATHS = ["/login", "/registro"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname.startsWith(path));
}

export async function proxy(request: NextRequest) {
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
    return NextResponse.redirect(url);
  }

  if (session && isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // `api` queda afuera: /api/auth/* son los endpoints de Better Auth (el enlace
  // de confirmación llega sin sesión) y /api/cron/* se autentica con su propio
  // header, nunca con cookies de sesión — ver app/api/cron/alerts/route.ts.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
