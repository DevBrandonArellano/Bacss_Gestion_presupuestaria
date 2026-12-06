import { timingSafeEqual } from "node:crypto";

/**
 * Vercel firma cada invocación de un cron con `Authorization: Bearer $CRON_SECRET`.
 * Sin la variable configurada se rechaza todo (fail closed). La comparación es
 * de tiempo constante para no filtrar el secreto por tiempos de respuesta.
 */
export function isAuthorizedCronRequest(authorizationHeader: string | null, secret = process.env.CRON_SECRET): boolean {
  if (!secret || !authorizationHeader) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorizationHeader);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
