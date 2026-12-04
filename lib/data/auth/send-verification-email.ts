import { Resend } from "resend";

interface VerificationEmail {
  to: string;
  url: string;
}

/**
 * Envía el enlace de confirmación de cuenta por Resend.
 *
 * Sin RESEND_API_KEY:
 * - en desarrollo/test, imprime el enlace en la consola del servidor para poder
 *   completar el registro en local sin un proveedor de correo;
 * - en producción, falla: un registro que nunca puede confirmarse es peor que
 *   un error visible.
 */
export async function sendVerificationEmail({ to, url }: VerificationEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY no configurada: no se puede enviar el correo de confirmación.");
    }
    console.info(`[auth] Enlace de confirmación para ${to}: ${url}`);
    return;
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL ?? "alertas@gestion-presupuestaria.app";
  const { error } = await new Resend(apiKey).emails.send({
    from: fromEmail,
    to,
    subject: "Confirma tu cuenta — Gestión Presupuestaria",
    text: `Hola. Para activar tu cuenta abre este enlace:\n\n${url}\n\nSi no creaste esta cuenta, ignora este correo.`,
  });

  // Resend puede resolver con éxito HTTP y traer el fallo en `error`.
  if (error) {
    throw new Error(`Resend rechazó el correo de confirmación: ${error.message}`);
  }
}
