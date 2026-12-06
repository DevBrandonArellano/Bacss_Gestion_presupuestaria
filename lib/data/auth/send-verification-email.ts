import { sendEmail } from "@/lib/data/email/send-email";

interface VerificationEmail {
  to: string;
  url: string;
}

/**
 * Envía el enlace de confirmación de cuenta. En producción sin proveedor de
 * correo falla: un registro que nunca puede confirmarse es peor que un error
 * visible (ver `sendEmail`).
 */
export async function sendVerificationEmail({ to, url }: VerificationEmail): Promise<void> {
  await sendEmail({
    to,
    subject: "Confirma tu cuenta — Gestión Presupuestaria",
    text: `Hola. Para activar tu cuenta abre este enlace:\n\n${url}\n\nSi no creaste esta cuenta, ignora este correo.`,
    devLog: `[auth] Enlace de confirmación para ${to}: ${url}`,
  });
}
