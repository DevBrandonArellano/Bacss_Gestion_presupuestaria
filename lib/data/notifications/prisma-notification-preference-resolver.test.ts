import { describe, expect, it, vi } from "vitest";
import { PrismaNotificationPreferenceResolver } from "@/lib/data/notifications/prisma-notification-preference-resolver";

function fakeClient(findUniqueResult: { enabled: boolean } | null) {
  return { notificationPreference: { findUnique: vi.fn().mockResolvedValue(findUniqueResult) } };
}

describe("PrismaNotificationPreferenceResolver", () => {
  it("devuelve el valor de `enabled` cuando existe una preferencia explícita", async () => {
    const client = fakeClient({ enabled: true });
    const resolver = new PrismaNotificationPreferenceResolver(client);

    const result = await resolver.isEnabled("user-1", "EMAIL", "THRESHOLD_70");

    expect(result).toBe(true);
    expect(client.notificationPreference.findUnique).toHaveBeenCalledWith({
      where: { userId_channel_alertType: { userId: "user-1", channel: "EMAIL", alertType: "THRESHOLD_70" } },
    });
  });

  it("respeta enabled=false explícito", async () => {
    const resolver = new PrismaNotificationPreferenceResolver(fakeClient({ enabled: false }));

    expect(await resolver.isEnabled("user-1", "EMAIL", "THRESHOLD_70")).toBe(false);
  });

  it("sin preferencia guardada, no envía por canales externos (opt-in explícito, nunca por defecto)", async () => {
    const resolver = new PrismaNotificationPreferenceResolver(fakeClient(null));

    const result = await resolver.isEnabled("user-1", "WHATSAPP", "PROJECTION");

    expect(result).toBe(false);
  });

  it("sin preferencia guardada, in-app queda habilitado (no sale de la app)", async () => {
    const resolver = new PrismaNotificationPreferenceResolver(fakeClient(null));

    expect(await resolver.isEnabled("user-1", "INAPP", "PROJECTION")).toBe(true);
  });
});
