import { expect, test } from "@playwright/test";

for (const [look, width] of [
  ["jane-doe", 1280],
  ["jane-doe-luxe-dark", 390],
] as const) {
  test(`regulars see their offer on /${look} at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${look}`);
    const offers = page.getByRole("region", { name: "For regulars" });
    await expect(offers).toContainText("Blowout card");
    await expect(offers).toContainText("After 9 Wash & blowout visits, get a free service.");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    await offers.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath("punch-cards.png") });
  });
}
