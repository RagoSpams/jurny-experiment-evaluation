import { test, expect } from "@playwright/test";
test("reviewer navigation and historical coverage walkthrough", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Open example report", exact: true })
    .click();
  await expect(page.locator(".arm-summary")).toHaveCount(2);
  await page.locator(".lift-summary").scrollIntoViewIfNeeded();
  await expect(page.locator(".lift-summary")).toContainText("30.77%");
  await page.getByRole("link", { name: "Benchmarks", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Configuration comparison",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByLabel("From date").fill("2026-11-01");
  await page.getByLabel("To date").fill("2026-11-30");
  await expect(page.getByText(/No comparable common coverage/)).toBeVisible();
  await page.getByRole("link", { name: "Experiments", exact: true }).click();
  await page
    .getByRole("button", { name: "Upload experiment", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
});
