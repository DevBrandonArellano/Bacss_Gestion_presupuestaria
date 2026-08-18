import { describe, expect, it, vi } from "vitest";
import { NotificationService } from "@/lib/core/notifications/notification-service";
import type { NotificationProvider } from "@/lib/core/notifications/notification-provider";
import type { NotificationPreferenceResolver } from "@/lib/core/notifications/notification-preferences";
import type { NotificationChannel, NotificationPayload } from "@/lib/core/notifications/types";

function fakeProvider(channel: NotificationChannel): NotificationProvider & { send: ReturnType<typeof vi.fn> } {
  return { channel, send: vi.fn().mockResolvedValue(undefined) };
}

function fakePreferences(enabledChannels: NotificationChannel[]): NotificationPreferenceResolver {
  return {
    isEnabled: vi.fn(async (_userId, channel) => enabledChannels.includes(channel)),
  };
}

const payload: NotificationPayload = {
  userId: "user-1",
  type: "WARNING",
  alertType: "THRESHOLD_70",
  title: "Alimentación al 70%",
  body: "Has usado el 70% de tu presupuesto de Alimentación.",
};

describe("NotificationService", () => {
  it("envía solo por los canales habilitados en las preferencias del usuario", async () => {
    const email = fakeProvider("EMAIL");
    const whatsapp = fakeProvider("WHATSAPP");
    const service = new NotificationService([email, whatsapp], fakePreferences(["EMAIL"]));

    const results = await service.send(payload);

    expect(email.send).toHaveBeenCalledWith(payload);
    expect(whatsapp.send).not.toHaveBeenCalled();
    expect(results).toEqual([
      { channel: "EMAIL", sent: true },
      { channel: "WHATSAPP", sent: false },
    ]);
  });

  it("no envía por ningún canal si todas las preferencias están deshabilitadas", async () => {
    const inApp = fakeProvider("INAPP");
    const service = new NotificationService([inApp], fakePreferences([]));

    await service.send(payload);

    expect(inApp.send).not.toHaveBeenCalled();
  });

  it("agregar un canal nuevo no requiere tocar NotificationService (Open/Closed)", async () => {
    const push = fakeProvider("PUSH");
    const service = new NotificationService([push], fakePreferences(["PUSH"]));

    await service.send(payload);

    expect(push.send).toHaveBeenCalledOnce();
  });

  it("un provider que falla no detiene el envío a los demás canales", async () => {
    const email = fakeProvider("EMAIL");
    email.send.mockRejectedValueOnce(new Error("SMTP caído"));
    const whatsapp = fakeProvider("WHATSAPP");
    const service = new NotificationService(
      [email, whatsapp],
      fakePreferences(["EMAIL", "WHATSAPP"]),
    );

    const results = await service.send(payload);

    expect(whatsapp.send).toHaveBeenCalledOnce();
    expect(results.find((r) => r.channel === "EMAIL")).toMatchObject({ sent: false });
    expect(results.find((r) => r.channel === "WHATSAPP")).toMatchObject({ sent: true });
  });
});
