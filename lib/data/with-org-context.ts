import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/data/prisma";

type TransactionClient = Prisma.TransactionClient;

/**
 * Ejecuta `fn` dentro de una transacción con `app.current_organization_id`
 * fijado a nivel de sesión, para que las políticas RLS de Postgres puedan
 * aislar las filas por organización como segunda barrera (además del filtro
 * `organizationId` que cada repositorio de lib/data ya aplica).
 */
export async function withOrgContext<T>(
  organizationId: string,
  fn: (tx: TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.current_organization_id', ${organizationId}, true)`;
    return fn(tx);
  });
}

export type { PrismaClient };
