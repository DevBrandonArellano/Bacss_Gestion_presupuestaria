"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNextPath } from "@/lib/core/safe-redirect";
import { auth } from "@/lib/data/auth/auth";
import { ensureUserProvisioned } from "@/lib/data/auth/ensure-user-provisioned";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Ingresa un email válido."),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
});

export interface AuthActionState {
  error?: string;
  pending?: boolean;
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
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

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
    if (errorCode(error)?.startsWith("USER_ALREADY_EXISTS")) {
      return { error: "Ya existe una cuenta con ese email. Inicia sesión." };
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
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  let userId: string;
  try {
    const result = await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
    userId = result.user.id;
  } catch (error) {
    const code = errorCode(error);
    if (code === "EMAIL_NOT_VERIFIED") {
      return { error: "Confirma tu email antes de entrar. Te reenviamos el enlace." };
    }
    if (code === "INVALID_EMAIL_OR_PASSWORD") {
      return { error: "Email o contraseña incorrectos." };
    }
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
