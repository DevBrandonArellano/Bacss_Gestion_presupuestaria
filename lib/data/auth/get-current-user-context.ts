import { cache } from "react";
import { prisma } from "@/lib/data/prisma";
import { createClient } from "@/lib/data/supabase/server";
import type { MembershipRole } from "@prisma/client";

export interface UserContext {
  userId: string;
  email: string;
  organizationId: string;
  role: MembershipRole;
}

/**
 * Resuelve el usuario autenticado de Supabase a su fila `User` y a la
 * organización activa en nuestra base de datos. Puramente de lectura: la
 * fila `User` y la organización personal se crean en
 * `ensureUserProvisioned` (signIn/signUp/callback), nunca aquí. `cache()`
 * evita repetir las queries cuando layout.tsx y la página llaman a esta
 * función en el mismo render. Devuelve `null` si no hay sesión.
 */
export const getCurrentUserContext = cache(async (): Promise<UserContext | null> => {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.email) return null;

  // Consultas directas con `prisma` (sin withOrgContext): `users` y
  // `memberships` no tienen RLS por diseño (prisma/rls-policies.sql) — a qué
  // organización pertenece un usuario es justamente lo que se resuelve acá,
  // antes de tener un organizationId con el cual fijar el contexto.
  const user = await prisma.user.findUnique({ where: { id: authUser.id } });
  if (!user) return null;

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
