export interface RateLimitRule {
  windowSeconds: number;
  max: number;
}

export interface RateLimitRecord {
  count: number;
  /** Epoch ms del último intento permitido. */
  lastRequest: number;
}

export type RateLimitDecision = { allowed: true; next: RateLimitRecord } | { allowed: false; retryAfterSeconds: number };

/**
 * Misma regla que el limitador de Better Auth (comparten la tabla
 * `rate_limits`): la ventana se mide desde el último intento permitido; al
 * llegar a `max`, se rechaza sin modificar el registro.
 */
export function decideRateLimit(current: RateLimitRecord | null, rule: RateLimitRule, now: number): RateLimitDecision {
  const windowMs = rule.windowSeconds * 1000;
  if (!current || now - current.lastRequest >= windowMs) return { allowed: true, next: { count: 1, lastRequest: now } };
  if (current.count >= rule.max) {
    return { allowed: false, retryAfterSeconds: Math.ceil((current.lastRequest + windowMs - now) / 1000) };
  }
  return { allowed: true, next: { count: current.count + 1, lastRequest: now } };
}

const TEN_MINUTES = 10 * 60;

/** Límites de autenticación (los aplica lib/data/auth/auth-rate-limit.ts). */
export const AUTH_RATE_LIMITS = {
  signInPerIp: { windowSeconds: TEN_MINUTES, max: 60 },
  signUpPerIp: { windowSeconds: 60 * 60, max: 10 },
  failuresPerAccountAndIp: { windowSeconds: TEN_MINUTES, max: 10 },
  failuresPerAccountWithIp: { windowSeconds: TEN_MINUTES, max: 50 },
  failuresPerAccount: { windowSeconds: TEN_MINUTES, max: 10 },
} satisfies Record<string, RateLimitRule>;

/**
 * Contadores de intentos FALLIDOS de login para una cuenta. Con IP de confianza,
 * el límite estricto es por cuenta+IP (alguien desde otro lugar no bloquea al
 * dueño) y uno más alto por cuenta frena el ataque distribuido. Sin IP de
 * confianza, solo por cuenta.
 */
export function signInFailureLimits(email: string, ip: string | null): { key: string; rule: RateLimitRule }[] {
  const account = email.trim().toLowerCase();
  if (!ip) return [{ key: `sign-in:fail:${account}`, rule: AUTH_RATE_LIMITS.failuresPerAccount }];
  return [
    { key: `sign-in:fail:${account}|${ip}`, rule: AUTH_RATE_LIMITS.failuresPerAccountAndIp },
    { key: `sign-in:fail:${account}`, rule: AUTH_RATE_LIMITS.failuresPerAccountWithIp },
  ];
}
