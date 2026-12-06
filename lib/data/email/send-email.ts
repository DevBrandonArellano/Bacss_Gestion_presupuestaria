import { Resend } from "resend";

export interface TransactionalEmail {
  to: string;
  subject: string;
  text: string;
  /** Línea que se imprime en la consola del servidor cuando no hay proveedor (desarrollo/test). */
  devLog: string;
}

/**
 * Envía un correo transaccional por Resend.
 *
 * Sin RESEND_API_KEY:
 * - en desarrollo/test, imprime `devLog` en la consola del servidor para poder
 *   completar el flujo en local sin un proveedor de correo;
 * - en producción, falla: el llamador decide si eso es fatal.
 */
export async function sendEmail({ to, subject, text, devLog }: TransactionalEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY no configurada: no se puede enviar el correo.");
    }
    console.info(devLog);
    return;
  }

  // `||` y no `??`: una variable definida pero vacía también usa el remitente por defecto.
  const fromEmail = process.env.RESEND_FROM_EMAIL || "alertas@gestion-presupuestaria.app";
  const { error } = await new Resend(apiKey).emails.send({ from: fromEmail, to, subject, text });

  // Resend puede resolver con éxito HTTP y traer el fallo en `error`.
  if (error) {
    throw new Error(`Resend rechazó el correo: ${error.message}`);
  }
}
