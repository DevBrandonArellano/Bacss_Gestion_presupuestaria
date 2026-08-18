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
 * organización activa en nuestra base de datos, creando la organización
 * personal la primera vez que el usuario aparece (sección 53 del brief).
 * Devuelve `null` si no hay sesión.
 */
export async function getCurrentUserContext(): Promise<UserContext | null> {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.email) return null;

  const user = await prisma.user.upsert({
    where: { id: authUser.id },
    update: {},
    create: { id: authUser.id, email: authUser.email },
  });

  const membership =
    (await prisma.membership.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    })) ?? (await createPersonalOrganization(user.id));

  return {
    userId: user.id,
    email: user.email,
    organizationId: membership.organizationId,
    role: membership.role,
  };
}

async function createPersonalOrganization(userId: string) {
  const organization = await prisma.organization.create({
    data: {
      name: "Personal",
      type: "PERSONAL",
      memberships: { create: { userId, role: "OWNER" } },
    },
    include: { memberships: true },
  });

  return organization.memberships[0];
}
