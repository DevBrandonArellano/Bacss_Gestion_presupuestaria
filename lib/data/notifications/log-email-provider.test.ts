import { describe, expect, it, vi } from "vitest";
import { LogEmailProvider } from "@/lib/data/notifications/log-email-provider";

const payload = { userId: "u1", type: "WARNING" as const, alertType: "THRESHOLD", title: "Comida: Alerta", body: "Vas en 90 %." };

describe("LogEmailProvider", () => {
  it("escribe el correo en el log con destinatario, título y cuerpo", async () => {
    const log = vi.fn();
    const provider = new LogEmailProvider({ resolveUserEmail: async () => "ana@example.test", log });
    await provider.send(payload);
    expect(provider.channel).toBe("EMAIL");
    expect(log).toHaveBeenCalledWith("[notificaciones] Correo para ana@example.test: Comida: Alerta — Vas en 90 %.");
  });

  it("falla si el usuario no tiene correo (el NotificationService lo registra como no enviado)", async () => {
    const provider = new LogEmailProvider({ resolveUserEmail: async () => null, log: vi.fn() });
    await expect(provider.send(payload)).rejects.toThrow("u1");
  });
});
