"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ROLES } from "@/lib/core/permissions";
import { actionError, validationError, type ActionState, ruleError } from "@/lib/data/action-result";
import { ACTIVE_ORG_COOKIE } from "@/lib/data/auth/active-organization";
import { authorize } from "@/lib/data/auth/authorize";
import { sendEmail } from "@/lib/data/email/send-email";
import { INVITATION_TTL_DAYS, organizationRepository } from "@/lib/data/repositories/organization-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

export type { ActionState };

const roleSchema = z.enum(ROLES, { error: "selectRole" });
const idSchema = z.string().min(1, "missingId");

async function setActiveOrganization(organizationId: string) {
  (await cookies()).set(ACTIVE_ORG_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

/** URL pública de la app: la de Better Auth si está configurada; si no, la del request. */
async function appOrigin(): Promise<string> {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL.replace(/\/$/, "");
  // El header Host lo controla quien hace el pedido: en producción el enlace del
  // correo debe salir de la URL configurada, nunca de la petición.
  // En Vercel (incluidos los previews) la plataforma fija VERCEL_URL.
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  if (process.env.NODE_ENV === "production") throw new Error("Falta BETTER_AUTH_URL para armar el enlace de invitación.");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export async function createOrganizationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Cualquier usuario puede crear su propia empresa (queda como OWNER).
  const access = await authorize(null);
  if (!access.ok) return access.state;
  const { context } = access;
  const name = z.string().trim().min(1, "companyName").max(80).safeParse(formData.get("name"));
  if (!name.success) return validationError(name.error.issues);

  let organizationId: string;
  try {
    organizationId = (await organizationRepository.createBusiness({ userId: context.userId, name: name.data })).id;
  } catch (error) {
    return actionError(error, "No se pudo crear la empresa.");
  }
  await setActiveOrganization(organizationId);
  revalidatePath("/", "layout");
  redirect("/organizacion");
}

export async function switchOrganizationAction(formData: FormData): Promise<void> {
  // Solo la sesión: la membresía se comprueba aquí y otra vez en cada request.
  const access = await authorize(null);
  if (!access.ok) redirect("/login");
  const id = idSchema.safeParse(formData.get("organizationId"));
  if (id.success && (await organizationRepository.isMember(access.context.userId, id.data))) {
    await setActiveOrganization(id.data);
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export type InviteState = ActionState & { link?: string; email?: string; emailSent?: boolean };

export async function inviteMemberAction(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const access = await authorize("members:manage");
  if (!access.ok) return access.state;
  const { context } = access;
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email("validEmail"), role: roleSchema })
    .safeParse({ email: formData.get("email"), role: formData.get("role") });
  if (!parsed.success) return validationError(parsed.error.issues);

  let origin: string;
  try {
    origin = await appOrigin();
  } catch (error) {
    return actionError(error, "inviteNoPublicUrl");
  }

  let token: string;
  try {
    ({ token } = await withOrgContext(context.organizationId, (tx) =>
      organizationRepository.invite(tx, { organizationId: context.organizationId, actorUserId: context.userId, ...parsed.data }),
    ));
  } catch (error) {
    return actionError(error, "No se pudo crear la invitación.");
  }

  const link = `${origin}/invitacion/${token}`;
  // El correo va después de confirmar la transacción: si falla, la invitación
  // existe igual y el enlace se muestra para compartirlo a mano.
  let emailSent = true;
  try {
    // En el idioma de quien invita: la persona invitada puede no tener cuenta todavía.
    const { d } = await getI18n();
    const params = { org: context.organizationName, inviter: context.email, role: d.common.roles[parsed.data.role], days: INVITATION_TTL_DAYS, link };
    await sendEmail({
      to: parsed.data.email,
      subject: interpolate(d.organizations.email.subject, params),
      text: interpolate(d.organizations.email.text, params),
      devLog: `[invitación] Enlace para ${parsed.data.email}: ${link}`,
    });
  } catch (error) {
    console.error("[invitación] No se pudo enviar el correo:", error);
    emailSent = false;
  }
  revalidatePath("/organizacion");
  return { success: true, link, email: parsed.data.email, emailSent };
}

export async function revokeInvitationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("members:manage");
  if (!access.ok) return access.state;
  const { context } = access;
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);
  try {
    await withOrgContext(context.organizationId, (tx) =>
      organizationRepository.revokeInvitation(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo revocar la invitación.");
  }
  revalidatePath("/organizacion");
  return { success: true };
}

export async function changeMemberRoleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("members:manage");
  if (!access.ok) return access.state;
  const { context } = access;
  const parsed = z
    .object({ userId: idSchema, role: roleSchema })
    .safeParse({ userId: formData.get("userId"), role: formData.get("role") });
  if (!parsed.success) return validationError(parsed.error.issues);
  try {
    await withOrgContext(context.organizationId, (tx) =>
      organizationRepository.changeRole(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        targetUserId: parsed.data.userId,
        role: parsed.data.role,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo cambiar el rol.");
  }
  revalidatePath("/organizacion");
  return { success: true };
}

export async function removeMemberAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("members:manage");
  if (!access.ok) return access.state;
  const { context } = access;
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);
  try {
    await withOrgContext(context.organizationId, (tx) =>
      organizationRepository.removeMember(tx, { organizationId: context.organizationId, actorUserId: context.userId, targetUserId: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo quitar al miembro.");
  }
  revalidatePath("/organizacion");
  return { success: true };
}

export async function acceptInvitationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Solo la sesión: el repositorio exige que el email de la sesión sea el invitado.
  const access = await authorize(null);
  if (!access.ok) return access.state;
  const { context } = access;
  const token = z.string().min(1).safeParse(formData.get("token"));
  if (!token.success) return ruleError("missingInviteLink");

  let organizationId: string;
  try {
    organizationId = await organizationRepository.acceptInvitation({ token: token.data, userId: context.userId, email: context.email });
  } catch (error) {
    return actionError(error, "No se pudo aceptar la invitación.");
  }
  await setActiveOrganization(organizationId);
  revalidatePath("/", "layout");
  redirect("/");
}
