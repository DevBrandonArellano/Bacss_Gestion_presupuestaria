import { prisma } from "@/lib/data/prisma";

/**
 * Crea la organización personal del usuario si todavía no tiene ninguna
 * (sección 53 del brief). Idempotente.
 *
 * Se llama desde el hook `user.create.after` de Better Auth (lib/data/auth/auth.ts)
 * y, como red de seguridad, desde `signIn` — nunca desde el camino de lectura
 * (`getCurrentUserContext`): con layout.tsx y la página renderizando en
 * paralelo, escrituras concurrentes desde ahí chocaban entre sí.
 */
export async function ensureUserProvisioned(userId: string): Promise<void> {
  const membership = await prisma.membership.findFirst({ where: { userId } });
  if (membership) return;

  await prisma.organization.create({
    data: {
      name: "Personal",
      type: "PERSONAL",
      memberships: { create: { userId, role: "OWNER" } },
    },
  });
}
