import { cookies, headers } from "next/headers";
import { cache } from "react";
import type { MembershipRole, OrganizationType } from "@prisma/client";
import { auth } from "@/lib/data/auth/auth";
import { ACTIVE_ORG_COOKIE } from "@/lib/data/auth/active-organization";
import { prisma } from "@/lib/data/prisma";

export interface UserContext {
  userId: string;
  email: string;
  organizationId: string;
  organizationName: string;
  organizationType: OrganizationType;
  role: MembershipRole;
}

/**
 * Resuelve la sesión de Better Auth a su usuario y a la organización activa.
 * Puramente de lectura: la organización personal se crea en
 * `ensureUserProvisioned` (registro/signIn), nunca aquí. `cache()`
 * evita repetir las queries cuando layout.tsx y la página llaman a esta
 * función en el mismo render. Devuelve `null` si no hay sesión.
 *
 * La organización activa sale de la cookie `ACTIVE_ORG_COOKIE` solo si el
 * usuario es miembro de ella; si no (cookie vieja, manipulada, o lo quitaron
 * de la organización), se usa su organización más antigua.
 */
export const getCurrentUserContext = cache(async (): Promise<UserContext | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { user } = session;
  const preferred = (await cookies()).get(ACTIVE_ORG_COOKIE)?.value;

  // Consulta directa con `prisma` (sin withOrgContext): `memberships` no tiene
  // RLS por diseño (prisma/rls-policies.sql) — a qué organización pertenece un
  // usuario es justamente lo que se resuelve acá, antes de tener un
  // organizationId con el cual fijar el contexto.
  const include = { organization: { select: { name: true, type: true } } } as const;
  const membership =
    (preferred ? await prisma.membership.findFirst({ where: { userId: user.id, organizationId: preferred }, include }) : null) ??
    (await prisma.membership.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, include }));
  if (!membership) return null;

  return {
    userId: user.id,
    email: user.email,
    organizationId: membership.organizationId,
    organizationName: membership.organization.name,
    organizationType: membership.organization.type,
    role: membership.role,
  };
});
