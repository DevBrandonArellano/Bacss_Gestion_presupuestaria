import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/data/prisma";
import { authRateLimitAfter, authRateLimitBefore } from "@/lib/data/auth/auth-rate-limit";
import { ensureUserProvisioned } from "@/lib/data/auth/ensure-user-provisioned";
import { trustedIpHeader } from "@/lib/data/auth/rate-limit";
import { sendVerificationEmail } from "@/lib/data/auth/send-verification-email";
import { DEFAULT_LOCALE } from "@/lib/i18n/locales";
import { getLocaleOr } from "@/lib/i18n/server";

/**
 * Autenticación propia sobre nuestro Postgres (reemplaza a Supabase Auth).
 * Usuarios en `users`, sesiones en `sessions`, credenciales (hash de la
 * contraseña) en `auth_accounts`, tokens de un solo uso en `verifications`.
 *
 * Variables: BETTER_AUTH_SECRET (firma de cookies/tokens, obligatoria en
 * producción) y BETTER_AUTH_URL (URL pública, base de los enlaces del correo).
 */
const ipHeader = trustedIpHeader();

export const auth = betterAuth({
  appName: "Gestión Presupuestaria",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),

  user: { modelName: "user" },
  // `Account` ya es la entidad de cuentas financieras: las credenciales de
  // login viven en `AuthAccount` (tabla `auth_accounts`).
  account: { modelName: "authAccount" },
  verification: { modelName: "verification" },
  session: {
    modelName: "session",
    // La sesión se valida en cada request (proxy.ts + getCurrentUserContext).
    // El cookie cache (firmado con BETTER_AUTH_SECRET) evita ir a la base en
    // cada una; costo: una sesión revocada sigue válida hasta 5 minutos.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
  },
  emailVerification: {
    sendOnSignUp: true,
    // Si alguien intenta entrar sin haber confirmado, se le reenvía el correo.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) =>
      sendVerificationEmail({ to: user.email, url, locale: await getLocaleOr(DEFAULT_LOCALE) }),
  },

  databaseHooks: {
    user: {
      create: {
        // La organización personal nace con el usuario (una sola vez, en el
        // registro), nunca en el camino de lectura — ver ensure-user-provisioned.
        after: async (user) => {
          await ensureUserProvisioned(user.id);
          // Idioma con el que se registró: los correos del cron se lo respetan desde el primer día.
          const locale = await getLocaleOr(DEFAULT_LOCALE);
          await prisma.user.update({ where: { id: user.id }, data: { locale } });
        },
      },
    },
  },

  // Límite genérico de Better Auth para los endpoints HTTP (/api/auth/*), en
  // Postgres (`rate_limits`) para que valga entre instancias. Corre solo en el
  // router HTTP: los límites de login/registro (también para `auth.api.*` desde
  // las Server Actions) son los hooks de auth-rate-limit.ts.
  rateLimit: { enabled: true, storage: "database", modelName: "rateLimit", window: 60, max: 100 },
  hooks: { before: authRateLimitBefore, after: authRateLimitAfter },

  advanced: {
    // Mismo formato de id que el resto del esquema (`@default(uuid())`).
    database: { generateId: "uuid" },
    // La IP solo cuenta si la fija un proxy de confianza (ver trustedClientIp);
    // sin él, Better Auth no la registra ni limita por una IP falsificable.
    ipAddress: ipHeader ? { ipAddressHeaders: [ipHeader] } : { disableIpTracking: true },
  },

  // Permite que las Server Actions escriban las cookies de sesión.
  plugins: [nextCookies()],
});
