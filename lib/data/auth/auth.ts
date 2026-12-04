import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/data/prisma";
import { ensureUserProvisioned } from "@/lib/data/auth/ensure-user-provisioned";
import { sendVerificationEmail } from "@/lib/data/auth/send-verification-email";

/**
 * Autenticación propia sobre nuestro Postgres (reemplaza a Supabase Auth).
 * Usuarios en `users`, sesiones en `sessions`, credenciales (hash de la
 * contraseña) en `auth_accounts`, tokens de un solo uso en `verifications`.
 *
 * Variables: BETTER_AUTH_SECRET (firma de cookies/tokens, obligatoria en
 * producción) y BETTER_AUTH_URL (URL pública, base de los enlaces del correo).
 */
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
    sendVerificationEmail: ({ user, url }) => sendVerificationEmail({ to: user.email, url }),
  },

  databaseHooks: {
    user: {
      create: {
        // La organización personal nace con el usuario (una sola vez, en el
        // registro), nunca en el camino de lectura — ver ensure-user-provisioned.
        after: async (user) => {
          await ensureUserProvisioned(user.id);
        },
      },
    },
  },

  // Mismo formato de id que el resto del esquema (`@default(uuid())`).
  advanced: { database: { generateId: "uuid" } },

  // Permite que las Server Actions escriban las cookies de sesión.
  plugins: [nextCookies()],
});
