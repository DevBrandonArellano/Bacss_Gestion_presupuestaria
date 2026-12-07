import { sendEmail } from "@/lib/data/email/send-email";
import type { Locale } from "@/lib/i18n/locales";
import { i18nFor } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

interface VerificationEmail {
  to: string;
  url: string;
  /** Idioma del correo: el de la petición que lo origina (registro o login). */
  locale: Locale;
}

/**
 * Envía el enlace de confirmación de cuenta. En producción sin proveedor de
 * correo falla: un registro que nunca puede confirmarse es peor que un error
 * visible (ver `sendEmail`).
 */
export async function sendVerificationEmail({ to, url, locale }: VerificationEmail): Promise<void> {
  const { d } = i18nFor(locale);
  await sendEmail({
    to,
    subject: d.auth.verificationEmail.subject,
    text: interpolate(d.auth.verificationEmail.text, { url }),
    devLog: `[auth] Enlace de confirmación para ${to}: ${url}`,
  });
}
