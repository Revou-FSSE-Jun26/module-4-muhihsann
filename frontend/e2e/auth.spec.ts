/**
 * Auth scenarios (task 30, R2.3, R2.4, R3.1, R3.2, design 7).
 */
import { expect, test } from "@playwright/test";
import { createUser, waitForHydration, type TestUser } from "./helpers/api";

let user: TestUser;

test.beforeAll(async () => {
  user = await createUser("E2E Auth User");
});

test("a valid login lands on the Dashboard", async ({ page }) => {
  await page.goto("/login");
  await waitForHydration(page.getByRole("form", { name: "Log in" }));
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome back, E2E!");
});

test("wrong credentials show an error and stay on /login", async ({ page }) => {
  await page.goto("/login");
  await waitForHydration(page.getByRole("form", { name: "Log in" }));
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByRole("form", { name: "Log in" }).getByRole("alert")).toHaveText("Invalid email or password");
  await expect(page).toHaveURL(/\/login$/);
});

test("a signed-out visit to / goes to /login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("after logging out, / goes to /login", async ({ page }) => {
  await page.goto("/login");
  await waitForHydration(page.getByRole("form", { name: "Log in" }));
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/$/);

  // The account menu lives in the sidebar; on a phone the sidebar is a drawer.
  const menu = page.getByRole("button", { name: "Open menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("complementary", { name: "Main navigation" }).getByRole("button", { name: /E2E Auth User/ }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});
