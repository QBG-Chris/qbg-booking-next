import { expect, test } from "@playwright/test";
import { bookingLooks } from "../../src/lib/looks";

for (const look of bookingLooks) {
  for (const theme of ["light", "dark"]) {
    test(`the ${look} look fits every screen in ${theme}`, async ({ page }) => {
      const slug = `jane-doe-${look}${theme === "dark" ? "-dark" : ""}`;
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of [`/${slug}`, `/book/${slug}`]) {
          await page.goto(path);
          const shell = page.locator("[data-look]:visible");
          await expect(shell).toHaveAttribute("data-look", look);
          await expect(shell).toHaveAttribute("data-theme", theme);
          await page.evaluate(() => document.fonts.ready);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          ).toBe(true);
        }
      }
    });
  }
}

test("the page carries the stylist's name and words, not BlendIQ's", async ({ page }) => {
  await page.goto("/jane-doe-luxe");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Jane Doe" })).toHaveAttribute(
    "href",
    "/jane-doe-luxe",
  );
  await expect(header).not.toContainText("BlendIQ");
  await expect(page.getByText("By appointment in East Nashville")).toBeVisible();
  await expect(page.getByText("Lived-in color for busy people.")).toBeVisible();
  await expect(page.getByText("Powered by BlendIQ")).toBeVisible();
  await page.getByRole("link", { name: "Book with Jane" }).click();
  await expect(page.getByRole("heading", { name: "Choose your service" })).toBeVisible();

  // Without words of their own, a stylist has the site's.
  await page.goto("/jane-doe");
  await expect(page.getByText("A fresh look starts here.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Book an appointment" })).toBeVisible();
});

test("the stylist's note follows what happens next", async ({ page }) => {
  await page.goto("/book/jane-doe-soft");
  await page.getByRole("radio", { name: "Signature haircut", exact: true }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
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
  await page.getByLabel("First name").fill("Alex");
  await page.getByLabel("Last name").fill("Smith");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill("alex@example.com");
  await page.getByLabel("Phone number").fill("5551234567");
  await page.getByRole("button", { name: "Review booking" }).click();
  await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText(/Your stylist will review it/)).toBeVisible();
  await expect(page.getByText(/Come with dry hair/)).toBeVisible();
});
