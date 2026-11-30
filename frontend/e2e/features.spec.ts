/**
 * Search, the notification bell, and the phone layout (task 32, R14.1, R14.3, R10.6, R5.3).
 * The board and the second user are set up through the API.
 */
import { expect, test } from "@playwright/test";
import { api, createUser, signIn, waitForHydration, type TestUser } from "./helpers/api";

let owner: TestUser;
let teammate: TestUser;
let boardId = "";

test.beforeAll(async () => {
  owner = await createUser("E2E Owner");
  teammate = await createUser("E2E Teammate");
  const board = await api.createBoard(owner, `E2E Features ${Date.now()}`);
  boardId = board.id;
  const todo = await api.createColumn(owner, boardId, "To Do");
  const doing = await api.createColumn(owner, boardId, "Doing");
  await api.createColumn(owner, boardId, "Review");
  await api.createColumn(owner, boardId, "Done");
  await api.createCard(owner, todo.id, "Fix the checkout bug");
  await api.createCard(owner, todo.id, "Draft the pricing page");
  await api.createCard(owner, doing.id, "Collect logo files");
});

test.afterAll(async () => {
  if (boardId) await api.deleteBoard(owner, boardId).catch(() => {});
});

test("search shows only the matching card, and says when nothing matches (R14.1, R14.3)", async ({ page, context, baseURL }) => {
  await signIn(context, owner, baseURL as string);
  await page.goto(`/boards/${boardId}`);
  await expect(page.getByRole("article")).toHaveCount(3);
  await waitForHydration(page.getByTestId("search-input"));
  await page.getByTestId("search-input").fill("checkout");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article", { name: /Fix the checkout bug/ })).toBeVisible();

  await page.getByTestId("search-input").fill("nothing like this");
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByText("No cards match.")).toBeVisible();

  await page.getByTestId("search-input").fill("");
  await expect(page.getByRole("article")).toHaveCount(3);
});

test("the bell shows an unread count after someone adds you to a board (R10.6)", async ({ page, context, baseURL }) => {
  const board = await api.createBoard(teammate, `E2E Shared ${Date.now()}`);
  await api.addMember(teammate, board.id, owner.email);
  try {
    await signIn(context, owner, baseURL as string);
    await page.goto("/");
    await expect(page.getByTestId("notification-badge")).toHaveText("1");
    await expect(page.getByTestId("notification-bell")).toHaveAccessibleName("Notifications, 1 unread");

    await page.getByTestId("notification-bell").click();
    await expect(page.getByText(`E2E Teammate added you to ${board.name}`)).toBeVisible();
  } finally {
    await api.deleteBoard(teammate, board.id).catch(() => {});
  }
});

test("on a phone the board scrolls sideways inside its strip, and the page doesn't (R5.3)", async ({ page, context, baseURL }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile"), "phone layout check");
  await signIn(context, owner, baseURL as string);
  await page.goto(`/boards/${boardId}`);
  await expect(page.getByRole("region", { name: /^Done/ })).toBeAttached();

  const strip = page.locator("[data-column-id]").first().locator("xpath=..");
  const sizes = await strip.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(sizes.scroll).toBeGreaterThan(sizes.client); // four 288 px columns on a 390 px screen

  const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(pageOverflow).toBeLessThanOrEqual(0);
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
});
