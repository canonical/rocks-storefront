import { expect, test } from "@playwright/test";
import { firstRockPath, setUpCspWatcher } from "./helpers";

test.describe("home page", () => {
  test("renders the welcome heading", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
  });

  test("lists rocks with links to their detail pages", async ({ page }) => {
    await page.goto("/");

    const cards = page.locator("a.name");

    await expect(cards.first()).toBeVisible();
    await expect(await cards.count()).toBeGreaterThan(0);
  });

  test("navigates to a rock from its card", async ({ page }) => {
    await page.goto("/");

    const card = page.locator("a.name").first();
    const name = (await card.innerText()).trim();
    await card.click();

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(encodeURIComponent(name)));
  });

  // The search box drives a debounced remote query, so a result here means the
  // page hydrated and the client-side round trip works.
  test("filters results from the search box", async ({ page, request }) => {
    const name = decodeURIComponent((await firstRockPath(request)).slice(1));

    await page.goto("/");
    await page.getByRole("searchbox", { name: "Search rocks" }).fill(name);

    await expect(page).toHaveURL(/[?&]q=/);
    await expect(
      page.getByRole("heading", { name, level: 5, exact: true }),
    ).toBeVisible();
  });

  test("filters results from the category checkboxes", async ({ page }) => {
    await page.goto("/");
    const data = page.getByRole("checkbox", { name: "Data" });
    const web = page.getByRole("checkbox", { name: "Web" });

    await data.check();
    await web.check();

    await expect(page).toHaveURL(/[?&]category=Data/);
    await expect(page).toHaveURL(/[?&]category=Web/);

    await data.uncheck();

    await expect(data).not.toBeChecked();
    await expect(web).toBeChecked();
    await expect(page).not.toHaveURL(/[?&]category=Data/);
    await expect(page).toHaveURL(/[?&]category=Web/);
  });
});

test.describe("home page without javascript", () => {
  test.use({ javaScriptEnabled: false });

  test("server renders the rock list", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator("a.name").first()).toBeVisible();
  });

  test("server renders the selected categories as checked", async ({
    page,
  }) => {
    await page.goto("/?category=Data&category=Web");

    await expect(page.getByRole("checkbox", { name: "Data" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Web" })).toBeChecked();
    await expect(
      page.getByRole("checkbox", { name: "Identity" }),
    ).not.toBeChecked();
  });
});

test.describe("CSP headers", () => {
  test("there are no CSP-related errors in console", async ({ page }) => {
    const cspErrors = await setUpCspWatcher(page);
    await page.goto("/");

    expect(cspErrors).toEqual([]);
  });
});
