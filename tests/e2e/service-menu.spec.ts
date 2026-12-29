import { expect, test } from "@playwright/test";

test("the menu shows photos, a favorite, and where a price starts", async ({ page }) => {
  await page.goto("/book/jane-doe");
  const color = page.getByRole("radio", { name: "Lived-in color", exact: true });
  await expect(color).toHaveAccessibleDescription(/Most loved.*2 hrs.*from \$180\.00/);
  await expect(page.getByRole("radio", { name: "Signature haircut" })).toHaveAccessibleDescription(
    /^1 hr\s*\$85\.00$/,
  );
  for (const image of await page.locator("fieldset img").all()) {
    await expect(image).toHaveJSProperty("complete", true);
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }

  const overview = page.getByRole("complementary", { name: "Appointment overview" });
  await color.check();
  await expect(overview).toContainText("Starting price");
  await expect(overview).toContainText("and the final price.");
  await page.getByRole("radio", { name: "Signature haircut" }).check();
  await expect(overview).toContainText("Service total");
  await expect(overview).not.toContainText("final price");
});
