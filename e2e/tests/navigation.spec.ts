import { expect, test } from "@playwright/test";
import { loginAs } from "../support/helpers";

/**
 * En una pantalla de portátil el menú lateral no cabe entero: tiene scroll
 * propio, todos los enlaces se alcanzan y la sección activa queda a la vista.
 */
test.describe("Menú lateral", () => {
  test.use({ viewport: { width: 1366, height: 640 } });

  test("todos los enlaces se alcanzan y la sección activa queda visible", async ({ page }) => {
    await loginAs(page, "dashboard");
    const nav = page.getByRole("navigation", { name: "Navegación principal" });
    const last = nav.getByRole("link").last();

    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    const href = await last.getAttribute("href");
    await last.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));

    // Tras navegar, el enlace activo (al final de la lista) se ve sin hacer scroll a mano.
    await page.reload();
    await expect(nav.locator('[aria-current="page"]')).toBeInViewport();
  });
});
