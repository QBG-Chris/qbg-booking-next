import { expect, test, type Page } from "@playwright/test";

const compare = (page: Page) =>
  page.getByRole("slider", { name: "Compare before and after: Lived-in blonde" });

test("dragging or using the keyboard compares before and after", async ({ page }) => {
  await page.goto("/jane-doe");
  const slider = compare(page);
  await slider.scrollIntoViewIfNeeded();
  await expect(slider).toHaveValue("50");
  const { x, y, width, height } = (await slider.boundingBox())!;

  // Passing over it does nothing.
  await page.mouse.move(x + width * 0.9, y + height / 2);
  await expect(slider).toHaveValue("50");
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.2, y + height / 2, { steps: 4 });
  await expect(slider).toHaveValue("20");
  // It follows past the edge until it's let go.
  await page.mouse.move(x - 40, y + height / 2, { steps: 4 });
  await expect(slider).toHaveValue("0");
  await page.mouse.up();
  await page.mouse.move(x + width / 2, y + height / 2);
  await expect(slider).toHaveValue("0");

  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("5");
});

test("booking a look starts with its service and tells the stylist", async ({ page }) => {
  await page.goto("/jane-doe-natural");
  await page.getByRole("link", { name: "Book this look: Copper refresh" }).click();
  await expect(page.getByRole("heading", { name: "Find your perfect time" })).toBeVisible();
  const overview = page.getByRole("complementary", { name: "Appointment overview" });
  await expect(overview).toContainText("You liked");
  await expect(overview).toContainText("Copper refresh");
  await expect(overview).toContainText("$180.00");

  const tomorrow = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 1);
    return day.toLocaleDateString("en-US");
  });
  const day = page.locator(`button[data-day="${tomorrow}"]`).first();
  if (!(await day.count())) await page.getByRole("button", { name: /next month/i }).click();
  await day.click();
  await page.getByRole("radio", { name: "10:00 AM", exact: true }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByLabel("Anything else?")).toHaveValue(
    "I’d love something like “Copper refresh” from your portfolio.",
  );

  // They can still choose another service.
  await page.getByRole("button", { name: "Step 1: Service" }).click();
  await expect(page.getByRole("radio", { name: "Lived-in color", exact: true })).toBeChecked();
});

test("a photo that's gone starts an ordinary booking", async ({ page }) => {
  await page.goto("/book/jane-doe?photo=not-there");
  await expect(page.getByRole("heading", { name: "Choose your service" })).toBeVisible();
  await expect(page.getByText("You liked")).toHaveCount(0);
});
