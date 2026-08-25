import { describe, expect, it, vi } from "vitest";
import { ResendEmailProvider } from "@/lib/data/notifications/resend-email-provider";
import type { NotificationPayload } from "@/lib/core/notifications/types";

const payload: NotificationPayload = {
  userId: "user-1",
  type: "WARNING",
  alertType: "THRESHOLD_70",
  title: "Alimentación al 70%",
  body: "Has usado el 70% de tu presupuesto de Alimentación.",
};

function fakeClient(sendResult: { data: unknown; error: unknown }) {
  return { emails: { send: vi.fn().mockResolvedValue(sendResult) } };
}

describe("ResendEmailProvider", () => {
  it("declara el canal EMAIL", () => {
    const provider = new ResendEmailProvider({
      client: fakeClient({ data: { id: "email-1" }, error: null }),
      fromEmail: "alertas@example.com",
      resolveUserEmail: vi.fn(),
    });

    expect(provider.channel).toBe("EMAIL");
  });

  it("resuelve el email del usuario y lo envía con Resend", async () => {
    const client = fakeClient({ data: { id: "email-1" }, error: null });
    const resolveUserEmail = vi.fn().mockResolvedValue("cliente@example.com");
    const provider = new ResendEmailProvider({ client, fromEmail: "alertas@example.com", resolveUserEmail });

    await provider.send(payload);

    expect(resolveUserEmail).toHaveBeenCalledWith("user-1");
    expect(client.emails.send).toHaveBeenCalledWith({
      from: "alertas@example.com",
      to: "cliente@example.com",
      subject: payload.title,
      text: payload.body,
    });
  });

  it("lanza si el usuario no tiene email resoluble (nunca envía a undefined/null)", async () => {
    const client = fakeClient({ data: { id: "email-1" }, error: null });
    const provider = new ResendEmailProvider({
      client,
      fromEmail: "alertas@example.com",
      resolveUserEmail: vi.fn().mockResolvedValue(null),
    });

    await expect(provider.send(payload)).rejects.toThrow(/user-1/);
    expect(client.emails.send).not.toHaveBeenCalled();
  });

  it("lanza si Resend devuelve un error en el cuerpo de la respuesta (no siempre lo tira como excepción)", async () => {
    const client = fakeClient({ data: null, error: { name: "validation_error", message: "dominio no verificado" } });
    const provider = new ResendEmailProvider({
      client,
      fromEmail: "alertas@example.com",
      resolveUserEmail: vi.fn().mockResolvedValue("cliente@example.com"),
    });

    await expect(provider.send(payload)).rejects.toThrow(/dominio no verificado/);
  });

  it("propaga si el propio cliente de Resend lanza (p.ej. error de red)", async () => {
    const client = { emails: { send: vi.fn().mockRejectedValue(new Error("fetch failed")) } };
    const provider = new ResendEmailProvider({
      client,
      fromEmail: "alertas@example.com",
      resolveUserEmail: vi.fn().mockResolvedValue("cliente@example.com"),
    });

    await expect(provider.send(payload)).rejects.toThrow("fetch failed");
  });
});
