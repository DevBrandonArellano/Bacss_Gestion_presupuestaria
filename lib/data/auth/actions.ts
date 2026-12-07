"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNextPath } from "@/lib/core/safe-redirect";
import { auth } from "@/lib/data/auth/auth";
import { ensureUserProvisioned } from "@/lib/data/auth/ensure-user-provisioned";
import { TOO_MANY_ATTEMPTS } from "@/lib/data/auth/auth-rate-limit";
import { getI18n } from "@/lib/i18n/server";
import { plural } from "@/lib/i18n/translate";

// Los mensajes son claves de `auth.errors` (se traducen al responder).
const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("invalidEmail"),
  password: z.string().min(8, "shortPassword"),
});

type AuthErrorKey = "invalidEmail" | "shortPassword";

async function invalidCredentials(issues: { message: string }[]): Promise<AuthActionState> {
  const { d } = await getI18n();
  const key = issues[0]?.message;
  return { error: key === "invalidEmail" || key === "shortPassword" ? d.auth.errors[key as AuthErrorKey] : d.auth.errors.invalidData };
}

export interface AuthActionState {
  error?: string;
  pending?: boolean;
}

/** Aviso de "demasiados intentos" en el idioma de la persona, con la espera que trae el error. */
async function tooManyMessage(error: unknown): Promise<string> {
  const { locale, d } = await getI18n();
  const seconds = isAPIError(error) ? (error.body as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds : undefined;
  const minutes = Math.max(1, Math.ceil((typeof seconds === "number" ? seconds : 60) / 60));
  return plural(locale, d.auth.errors.tooMany, minutes);
}

function errorCode(error: unknown): string | undefined {
  if (!isAPIError(error)) return undefined;
  const code = (error.body as { code?: unknown } | undefined)?.code;
  return typeof code === "string" ? code : undefined;
}

export async function signUp(_prev: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return invalidCredentials(parsed.error.issues);

  try {
    await auth.api.signUpEmail({
      body: {
        ...parsed.data,
        // Better Auth exige `name`; el formulario no lo pide todavía.
        name: parsed.data.email.split("@")[0],
        callbackURL: "/",
      },
      headers: await headers(),
    });
  } catch (error) {
    if (errorCode(error) === TOO_MANY_ATTEMPTS) return { error: await tooManyMessage(error) };
    if (errorCode(error)?.startsWith("USER_ALREADY_EXISTS")) {
      return { error: (await getI18n()).d.auth.errors.alreadyExists };
    }
    throw error;
  }

  // Con requireEmailVerification no hay sesión hasta confirmar el correo; el
  // enlace (GET /api/auth/verify-email) inicia sesión y redirige a "/".
  return { pending: true };
}

export async function signIn(_prev: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return invalidCredentials(parsed.error.issues);

  let userId: string;
  try {
    // Los límites de intentos los aplican los hooks de Better Auth (auth-rate-limit.ts).
    const result = await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
    userId = result.user.id;
  } catch (error) {
    const code = errorCode(error);
    if (code === TOO_MANY_ATTEMPTS) return { error: await tooManyMessage(error) };
    if (code === "EMAIL_NOT_VERIFIED") return { error: (await getI18n()).d.auth.errors.notVerified };
    if (code === "INVALID_EMAIL_OR_PASSWORD") return { error: (await getI18n()).d.auth.errors.wrongCredentials };
    throw error;
  }

  // Red de seguridad: si el hook de registro falló a mitad, la organización se
  // crea aquí y el usuario no queda sin acceso.
  await ensureUserProvisioned(userId);
  redirect(safeNextPath(formData.get("next")));
}

export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
