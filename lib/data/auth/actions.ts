"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/data/supabase/server";
import { ensureUserProvisioned } from "@/lib/data/auth/ensure-user-provisioned";

const credentialsSchema = z.object({
  email: z.string().trim().email("Ingresa un email válido."),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
});

export interface AuthActionState {
  error?: string;
  pending?: boolean;
}

export async function signUp(_prev: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const origin = (await headers()).get("origin");
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: origin ? { emailRedirectTo: `${origin}/auth/callback` } : undefined,
  });

  if (error) {
    return { error: error.message };
  }

  // Con "Confirm email" activado en Supabase Auth, signUp no abre sesión de
  // inmediato: hay que esperar a que el usuario confirme desde el correo
  // (ver app/auth/callback/route.ts) antes de redirigir.
  if (!data.session || !data.user) {
    return { pending: true };
  }

  await ensureUserProvisioned({ id: data.user.id, email: parsed.data.email });
  redirect("/");
}

export async function signIn(_prev: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: "Email o contraseña incorrectos." };
  }

  await ensureUserProvisioned({ id: data.user.id, email: parsed.data.email });
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
