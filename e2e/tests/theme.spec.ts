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
    // Hay un selector en la barra lateral (móvil) y otro en la cabecera (escritorio); se usa el visible.
    const theme = page.getByRole("group", { name: "Tema" }).locator("visible=true");
    await theme.getByRole("button", { name: "Oscuro" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(theme.getByRole("button", { name: "Oscuro" })).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(theme.getByRole("button", { name: "Oscuro" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    expect(errors.filter((text) => /hydrat|script tag/i.test(text))).toEqual([]);

    // Claro explícito; Sistema vuelve al predeterminado (el navegador de prueba es claro).
    await theme.getByRole("button", { name: "Claro" }).click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await theme.getByRole("button", { name: "Sistema" }).click();
    await expect(theme.getByRole("button", { name: "Sistema" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  });
});
