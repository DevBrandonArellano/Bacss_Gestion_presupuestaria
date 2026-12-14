import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { AUTH_RATE_LIMITS, signInFailureLimits } from "@/lib/core/rate-limit";
import { consumeRateLimit, peekRateLimit, resetRateLimit, retryMessage, trustedClientIp } from "@/lib/data/auth/rate-limit";

/**
 * Límites de login y registro como hooks de Better Auth: el pipeline de hooks
 * corre igual para el endpoint HTTP (/api/auth/*) y para `auth.api.*` desde las
 * Server Actions, así ningún camino queda sin límite.
 */

export const TOO_MANY_ATTEMPTS = "TOO_MANY_ATTEMPTS";

function tooMany(retryAfterSeconds: number): APIError {
  // retryAfterSeconds viaja en el cuerpo para que la UI arme el aviso en el idioma de la persona.
  return new APIError("TOO_MANY_REQUESTS", { message: retryMessage(retryAfterSeconds), code: TOO_MANY_ATTEMPTS, retryAfterSeconds });
}

function emailOf(body: unknown): string | null {
  const email = (body as { email?: unknown } | undefined)?.email;
  return typeof email === "string" && email.trim() ? email : null;
}

export const authRateLimitBefore = createAuthMiddleware(async (ctx) => {
  const ip = trustedClientIp(ctx.headers);

  if (ctx.path === "/sign-in/email") {
    if (ip) {
      const perIp = await consumeRateLimit(`sign-in:ip:${ip}`, AUTH_RATE_LIMITS.signInPerIp);
      if (!perIp.allowed) throw tooMany(perIp.retryAfterSeconds);
    }
    const email = emailOf(ctx.body);
    if (!email) return;
    // Solo se consulta: los intentos se cuentan en `after`, y solo si fallan.
    for (const { key, rule } of signInFailureLimits(email, ip)) {
      const limit = await peekRateLimit(key, rule);
      if (!limit.allowed) throw tooMany(limit.retryAfterSeconds);
    }
  }

  if (ctx.path === "/sign-up/email" && ip) {
    const perIp = await consumeRateLimit(`sign-up:ip:${ip}`, AUTH_RATE_LIMITS.signUpPerIp);
    if (!perIp.allowed) throw tooMany(perIp.retryAfterSeconds);
  }
});

export const authRateLimitAfter = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/sign-in/email") return;
  const email = emailOf(ctx.body);
  if (!email) return;
  const limits = signInFailureLimits(email, trustedClientIp(ctx.headers));
  const returned = ctx.context.returned;

  if (isAPIError(returned)) {
    const code = (returned.body as { code?: unknown } | undefined)?.code;
    // Contraseña incorrecta (o cuenta inexistente: mismo código, sin revelar cuál).
    if (code === "INVALID_EMAIL_OR_PASSWORD") {
      for (const { key, rule } of limits) await consumeRateLimit(key, rule);
    }
    return;
  }
  // Login correcto: el dueño de la cuenta no arrastra los fallos anteriores.
  for (const { key } of limits) await resetRateLimit(key);
});
