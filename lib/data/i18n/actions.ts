"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { auth } from "@/lib/data/auth/auth";
import { prisma } from "@/lib/data/prisma";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/locales";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Guarda el idioma elegido: en una cookie (vale también sin sesión, p. ej. en
 * el login) y, si hay sesión, en `users.locale` para que los correos y las
 * notificaciones que genera el cron le lleguen en su idioma. Un valor que no
 * es un idioma soportado se ignora.
 */
export async function setLocaleAction(formData: FormData): Promise<void> {
  const locale = formData.get("locale");
  if (!isLocale(locale)) return;

  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });

  const session = await auth.api.getSession({ headers: await headers() });
  if (session) await prisma.user.update({ where: { id: session.user.id }, data: { locale } });

  revalidatePath("/", "layout");
}
