import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "../support/helpers";

/** Hay un selector en la barra lateral (móvil) y otro en la cabecera (escritorio); se usa el visible. */
const languageSelect = (page: Page) => page.getByTestId("language-select").locator("visible=true");

test.describe("Idioma", () => {
  test("cambiar a inglés, francés y portugués traduce la app, se conserva al recargar y vuelve a español", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await loginAs(page, "dashboardEmpty");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    const nav = page.getByRole("navigation", { name: "Navegación principal" });
    await expect(nav.getByRole("link", { name: "Presupuestos" })).toBeVisible();

    const cases = [
      { locale: "en", nav: "Main navigation", budgets: "Budgets", heading: "Dashboard" },
      { locale: "fr", nav: "Navigation principale", budgets: "Budgets", heading: "Tableau de bord" },
      { locale: "pt", nav: "Navegação principal", budgets: "Orçamentos", heading: "Painel" },
    ];
    for (const expected of cases) {
      await languageSelect(page).selectOption(expected.locale);
      await expect(page.locator("html")).toHaveAttribute("lang", expected.locale);
      await expect(page.getByRole("heading", { level: 1, name: expected.heading })).toBeVisible();
      await expect(page.getByRole("navigation", { name: expected.nav }).getByRole("link", { name: expected.budgets })).toBeVisible();
    }

    // La elección queda guardada (cookie): sobrevive a recargar y a navegar.
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt");
    await expect(languageSelect(page)).toHaveValue("pt");
    await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Orçamentos" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Orçamentos" })).toBeVisible();

    await languageSelect(page).selectOption("es");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("heading", { level: 1, name: "Presupuestos" })).toBeVisible();
    expect(errors.filter((text) => /hydrat|script tag/i.test(text))).toEqual([]);
  });

  test("la pantalla de ingreso también se puede cambiar de idioma", async ({ page }) => {
    await page.goto("/login");
    await languageSelect(page).selectOption("fr");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
    await languageSelect(page).selectOption("es");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
  });
});
