import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/data/auth/auth";
import { prisma } from "@/lib/data/prisma";
import type { MembershipRole } from "@prisma/client";

export interface UserContext {
  userId: string;
  email: string;
  organizationId: string;
  role: MembershipRole;
}

/**
 * Resuelve la sesión de Better Auth a su usuario y a la organización activa.
 * Puramente de lectura: la organización personal se crea en
 * `ensureUserProvisioned` (registro/signIn), nunca aquí. `cache()`
 * evita repetir las queries cuando layout.tsx y la página llaman a esta
 * función en el mismo render. Devuelve `null` si no hay sesión.
 */
export const getCurrentUserContext = cache(async (): Promise<UserContext | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { user } = session;

  // Consulta directa con `prisma` (sin withOrgContext): `memberships` no tiene
  // RLS por diseño (prisma/rls-policies.sql) — a qué organización pertenece un
  // usuario es justamente lo que se resuelve acá, antes de tener un
  // organizationId con el cual fijar el contexto.
  const membership = await prisma.membership.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) return null;

  return {
    userId: user.id,
    email: user.email,
    organizationId: membership.organizationId,
    role: membership.role,
  };
});
