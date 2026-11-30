/**
 * The Kanban journey (task 31, design 7): one fresh user, one serial run.
 * Log in → create a board → add "To Do" and "Done" → create a card → drag it to "Done" →
 * reload, still in "Done" → add a comment → edit the comment.
 * Desktop only: dragging needs a mouse. The phone keyboard path (Status select) is covered by
 * the React Testing Library suite.
 */
import { expect, test, type Page } from "@playwright/test";
import { api, createUser, waitForHydration, type TestUser } from "./helpers/api";

test.describe.configure({ mode: "serial" });

let user: TestUser;
let page: Page;
let boardId = "";
const boardName = `E2E Journey ${Date.now()}`;
const cardTitle = "Write the release notes";

test.beforeAll(async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "drag-and-drop runs on the desktop project");
  user = await createUser("E2E Kanban User");
  page = await browser.newPage();
});

test.afterAll(async () => {
  if (boardId) await api.deleteBoard(user, boardId).catch(() => {});
  await page?.close();
});

test("1. log in", async () => {
  await page.goto("/login");
  await waitForHydration(page.getByRole("form", { name: "Log in" }));
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("list", { name: "Your workload" })).toBeVisible();
});

test("2. create a board", async () => {
  await page.getByRole("button", { name: "New board" }).first().click();
  await page.getByRole("textbox", { name: "Board name" }).fill(boardName);
  await page.getByRole("button", { name: "Create board" }).click();

  const tile = page.getByTestId("board-card").filter({ hasText: boardName });
  await expect(tile).toBeVisible();
  await tile.click();
  await expect(page.getByRole("heading", { level: 1, name: boardName })).toBeVisible();
  boardId = new URL(page.url()).pathname.split("/").pop() ?? "";
});

test("3. add the columns To Do and Done", async () => {
  for (const name of ["To Do", "Done"]) {
    await page.getByRole("button", { name: "Add column" }).click();
    await page.getByRole("textbox", { name: "Column name" }).fill(name);
    await page.getByRole("button", { name: "Add column" }).last().click();
    await expect(page.getByRole("region", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
});

test("4. create a card in To Do", async () => {
  await page.getByRole("button", { name: "New card in To Do" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill(cardTitle);
  await page.getByRole("button", { name: "Create card" }).click();

  const todo = page.getByRole("region", { name: /^To Do/ });
  await expect(todo.getByRole("article", { name: new RegExp(cardTitle) })).toBeVisible();
});

test("5. drag the card to Done", async () => {
  const card = page.getByRole("region", { name: /^To Do/ }).getByRole("article", { name: new RegExp(cardTitle) });
  const done = page.getByRole("region", { name: /^Done/ });
  const from = await card.boundingBox();
  const to = await done.boundingBox();
  if (!from || !to) throw new Error("card or column not on screen");

  // A real HTML5 drag: press, move in small steps, release over the column.
  await page.mouse.move(from.x + from.width / 2, from.y + 30);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + 40, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 20 });
  await page.mouse.up();

  await expect(done.getByRole("article", { name: new RegExp(cardTitle) })).toBeVisible();
  await expect(done.locator("[aria-busy]")).toHaveCount(0); // the save has finished
});

test("6. reload: the card is still in Done", async () => {
  await page.reload();
  const done = page.getByRole("region", { name: /^Done/ });
  await expect(done.getByRole("article", { name: new RegExp(cardTitle) })).toBeVisible();
  await expect(page.getByRole("region", { name: /^To Do/ }).getByRole("article")).toHaveCount(0);

  const saved = await api.boardDetail(user, boardId);
  expect(saved.columns.find((c) => c.name === "Done")?.cards.map((c) => c.title)).toEqual([cardTitle]);
});

test("7. open the card and add a comment", async () => {
  await page.getByRole("button", { name: cardTitle }).click();
  const dialog = page.getByRole("dialog", { name: cardTitle });
  await expect(dialog.getByText("No comments yet.")).toBeVisible();

  await dialog.getByTestId("comment-input").fill("Draft is in the shared folder.");
  await dialog.getByRole("button", { name: "Post comment" }).click();
  await expect(dialog.getByText("Draft is in the shared folder.")).toBeVisible();
});

test("8. edit the comment", async () => {
  const dialog = page.getByRole("dialog", { name: cardTitle });
  await dialog.getByRole("button", { name: "Edit your comment" }).click();
  const box = dialog.getByRole("textbox", { name: "Edit comment" });
  await box.fill("Draft is in the shared folder, ready for review.");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();

  await expect(dialog.getByText("Draft is in the shared folder, ready for review.")).toBeVisible();
  await expect(dialog.getByText(/edited/)).toBeVisible();
});
