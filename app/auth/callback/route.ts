import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/data/supabase/server";
import { ensureUserProvisioned } from "@/lib/data/auth/ensure-user-provisioned";

/**
 * Intercambia el `code` del enlace de confirmación de email (o de un magic
 * link) por una sesión. `proxy.ts` ya trata esta ruta como pública.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user?.email) {
      await ensureUserProvisioned({ id: data.user.id, email: data.user.email });
      return NextResponse.redirect(`${origin}/`);
    }
  }

  const url = new URL("/login", origin);
  url.searchParams.set("error", "No pudimos confirmar tu cuenta. Intenta iniciar sesión de nuevo.");
  return NextResponse.redirect(url);
}
