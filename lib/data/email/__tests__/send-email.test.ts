import { afterEach, describe, expect, it, vi } from "vitest";

const send = vi.fn();
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

const { sendEmail } = await import("@/lib/data/email/send-email");
const mail = { to: "a@b.test", subject: "Hola", text: "Texto", devLog: "[test] enlace" };

afterEach(() => {
  vi.unstubAllEnvs();
  send.mockReset();
});

describe("sendEmail", () => {
  it("sin clave en desarrollo escribe el enlace en la consola y no llama a Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("NODE_ENV", "development");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendEmail(mail);
    expect(info).toHaveBeenCalledWith("[test] enlace");
    expect(send).not.toHaveBeenCalled();
    info.mockRestore();
  });

  it("sin clave en producción falla", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("NODE_ENV", "production");
    await expect(sendEmail(mail)).rejects.toThrow(/RESEND_API_KEY/);
  });

  it("con clave envía; un remitente vacío usa el de por defecto; un error de Resend se propaga", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    send.mockResolvedValueOnce({ error: null });
    await sendEmail(mail);
    expect(send).toHaveBeenCalledWith({ from: "alertas@gestion-presupuestaria.app", to: "a@b.test", subject: "Hola", text: "Texto" });
    send.mockResolvedValueOnce({ error: { message: "dominio no verificado" } });
    await expect(sendEmail(mail)).rejects.toThrow(/dominio no verificado/);
  });
});
