import { expect, test } from "@playwright/test";
import { loginAs } from "../support/helpers";

test.describe("Tema", () => {
  // Regresión: con el tema oscuro guardado, el ícono del botón se elegía en JS y
  // el HTML del servidor no coincidía con el del cliente (error de hidratación).
  // El bucle de verificación falla si el log del servidor registra ese error.
  test("el tema oscuro elegido se conserva al recargar sin errores de hidratación", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await loginAs(page, "dashboardEmpty");
    await page.getByRole("button", { name: "Cambiar tema" }).first().click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    expect(errors.filter((text) => /hydrat|script tag/i.test(text))).toEqual([]);

    // Dejar el tema como estaba para no afectar otras specs.
    await page.getByRole("button", { name: "Cambiar tema" }).first().click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  });
});
