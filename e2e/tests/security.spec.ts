import { expect, test } from "@playwright/test";
import { loginAs, loginWith } from "../support/helpers";

test.describe("Seguridad", () => {
  test("las respuestas llevan CSP con nonce y las cabeceras de endurecimiento", async ({ request }) => {
    const response = await request.get("/login");
    const headers = response.headers();
    const csp = headers["content-security-policy"] ?? "";
    const scriptSrc = csp.split("; ").find((d) => d.startsWith("script-src ")) ?? "";
    expect(scriptSrc).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["permissions-policy"]).toContain("camera=()");
    // Nonce distinto en cada pedido.
    const again = (await request.get("/login")).headers()["content-security-policy"];
    expect(again).not.toBe(csp);
  });

  test("las páginas principales no violan la CSP", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && /Content Security Policy/i.test(message.text())) violations.push(message.text());
    });
    // `dashboard` tiene presupuesto, gastos y gráficos sembrados; solo lee.
    await loginAs(page, "dashboard");
    for (const path of ["/", "/presupuestos", "/gastos", "/cuentas", "/metas", "/escenarios", "/reportes", "/auditoria", "/organizacion"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
    expect(violations).toEqual([]);
  });

  test("tras 10 intentos fallidos sobre una cuenta, el login se bloquea con un aviso", async ({ page }) => {
    const email = `fuerza-bruta-${Date.now()}@e2e.test`;
    for (let attempt = 1; attempt <= 10; attempt++) {
      await loginWith(page, email, "contraseña-incorrecta");
      await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();
    }
    await loginWith(page, email, "contraseña-incorrecta");
    await expect(page.getByText(/Demasiados intentos\. Vuelve a intentarlo en \d+ minutos?\./)).toBeVisible();
  });
});
