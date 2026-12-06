import { randomUUID } from "node:crypto";
import { decideRateLimit, type RateLimitRule } from "@/lib/core/rate-limit";
import { prisma } from "@/lib/data/prisma";

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/**
 * Consume un intento para `key` en `auth_attempt_limits`. Atómico ante pedidos
 * concurrentes: crea la fila si falta y la bloquea (`FOR UPDATE`) mientras
 * decide.
 */
export async function consumeRateLimit(key: string, rule: RateLimitRule, now = Date.now()): Promise<RateLimitResult> {
  return prisma.$transaction(async (tx) => {
    // Fila nueva con lastRequest = 0: `decideRateLimit` la trata como ventana vencida (cuenta 1).
    await tx.$executeRaw`INSERT INTO auth_attempt_limits (id, key, count, "lastRequest") VALUES (${randomUUID()}, ${key}, 0, 0) ON CONFLICT (key) DO NOTHING`;
    const [row] = await tx.$queryRaw<{ count: number; lastRequest: bigint }[]>`SELECT count, "lastRequest" FROM auth_attempt_limits WHERE key = ${key} FOR UPDATE`;
    const decision = decideRateLimit({ count: row.count, lastRequest: Number(row.lastRequest) }, rule, now);
    if (!decision.allowed) return decision;
    await tx.$executeRaw`UPDATE auth_attempt_limits SET count = ${decision.next.count}, "lastRequest" = ${BigInt(decision.next.lastRequest)} WHERE key = ${key}`;
    return { allowed: true as const };
  });
}

/** ¿Se superó el límite? Sin consumir (para contar solo los intentos fallidos). */
export async function peekRateLimit(key: string, rule: RateLimitRule, now = Date.now()): Promise<RateLimitResult> {
  const row = await prisma.authAttemptLimit.findUnique({ where: { key }, select: { count: true, lastRequest: true } });
  const decision = decideRateLimit(row ? { count: row.count, lastRequest: Number(row.lastRequest) } : null, rule, now);
  return decision.allowed ? { allowed: true } : decision;
}

export async function resetRateLimit(key: string): Promise<void> {
  await prisma.authAttemptLimit.deleteMany({ where: { key } });
}

/**
 * IP del cliente SOLO si la puso un proxy de confianza; si no, `null` (y no se
 * limita por IP: un header que el cliente puede escribir no sirve para eso).
 * - En Vercel, `x-forwarded-for` lo fija la plataforma (pisa el del cliente).
 * - Detrás de otro proxy/ingress, `TRUSTED_PROXY_IP_HEADER` nombra el header
 *   que ese proxy reescribe (p. ej. `x-real-ip`).
 */
export function trustedClientIp(headers: Headers | undefined): string | null {
  const header = trustedIpHeader();
  if (!headers || !header) return null;
  return headers.get(header)?.split(",")[0]?.trim() || null;
}

/** Header con la IP real del cliente, o `null` si no hay un proxy de confianza. */
export function trustedIpHeader(): string | null {
  return process.env.TRUSTED_PROXY_IP_HEADER?.trim().toLowerCase() || (process.env.VERCEL === "1" ? "x-forwarded-for" : null);
}

export function retryMessage(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `Demasiados intentos. Vuelve a intentarlo en ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`;
}
