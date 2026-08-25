import { prisma } from "@/lib/data/prisma";

/**
 * Crea la fila `User` y, si es la primera vez que aparece, su organización
 * personal (sección 53 del brief). Se llama explícitamente desde signIn,
 * signUp y el callback de confirmación de email — nunca desde el camino de
 * lectura (`getCurrentUserContext`), que antes hacía este mismo upsert en
 * cada render. Con layout.tsx y la página renderizando en paralelo, dos
 * upserts concurrentes con el mismo `id` podían chocar contra el unique
 * constraint (uno gana el INSERT, el otro revienta) en vez de resolverse
 * como update — de ahí que este paso viva solo en las acciones de auth,
 * que se invocan una única vez por login/registro.
 */
export async function ensureUserProvisioned(authUser: { id: string; email: string }): Promise<void> {
  const user = await prisma.user.upsert({
    where: { id: authUser.id },
    update: {},
    create: { id: authUser.id, email: authUser.email },
  });

  const membership = await prisma.membership.findFirst({ where: { userId: user.id } });
  if (membership) return;

  await prisma.organization.create({
    data: {
      name: "Personal",
      type: "PERSONAL",
      memberships: { create: { userId: user.id, role: "OWNER" } },
    },
  });
}
