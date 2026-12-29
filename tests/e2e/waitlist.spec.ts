import { expect, test } from "@playwright/test";

test("a full day offers the waitlist", async ({ page }) => {
  // Every time is taken.
  await page.route("**/api/stylists/jane-doe/availability**", (route) =>
    route.fulfill({
      json: { busy: [{ appointment_start_time: "00:00", appointment_end_time: "23:59" }] },
    }),
  );
  await page.goto("/book/jane-doe");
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

  await page.getByRole("button", { name: "Join the waitlist" }).click();
  const form = page.getByRole("form", { name: "Join the waitlist" });
  await form.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(form.getByText("First name must be at least 2 characters.")).toBeVisible();
  await expect(form.getByLabel("First name")).toBeFocused();

  await form.getByLabel("Which days work?").selectOption({ label: "Any day in the next 2 weeks" });
  await form.getByLabel("What time of day?").selectOption("morning");
  await form.getByLabel("First name").fill("Alex");
  await form.getByLabel("Last name").fill("Smith");
  await form.getByLabel("Email").fill("alex@example.com");
  await form.getByLabel("Phone number").fill("5551234567");
  // Agreeing to texts is a choice of its own.
  const texts = form.getByRole("checkbox", { name: "Text me when a time opens up" });
  await expect(texts).not.toBeChecked();
  await texts.check();
  const sent = page.waitForRequest("**/api/waitlist");
  await form.getByRole("button", { name: "Join the waitlist" }).click();
  expect((await sent).postDataJSON()).toMatchObject({
    slug: "jane-doe",
    serviceId: "cut",
    flexibleDays: 14,
    hours: "morning",
    textConsent: true,
  });
  // The development server compiles the endpoint on its first request.
  await expect(page.getByText("You’re on the waitlist")).toBeVisible({ timeout: 20_000 });
});
