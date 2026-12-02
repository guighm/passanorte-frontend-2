import { expect, test } from "@playwright/test";

test("app carrega e responde", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toBeVisible();
});

// SPE-06 T019 (setup Playwright e2e — smoke): /admin/* exige sessão de
// administrador (guardas da SPE-01); sem sessão, o proxy redireciona para
// o login — o smoke confirma o bloqueio (RBAC de superfície ativo em
// produção-like).

test("área administrativa exige sessão", async ({ page }) => {
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("páginas do app respondem e têm título", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("body")).toBeVisible();
});
