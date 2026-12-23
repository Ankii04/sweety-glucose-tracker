import { test, expect } from "@playwright/test";
import { db } from "../server/db.js";
import { randomUUID } from "node:crypto";
test.afterAll(async () => {
  await db.end();
});
test("new account can correct invalid input, edit and delete a reading", async ({
  page,
}) => {
  const email = randomUUID() + "@example.test";
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  try {
    await page.goto("/");
    await click("New to Sweety? Create account");
    await page.getByLabel("Name").fill("Test");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("test-pass-123");
    await click("Create account");
    await expect(page.getByText(/No readings/)).toBeVisible();
    await click("Add reading");
    await click("Save reading");
    await expect(page.getByRole("alert")).toContainText("enter a glucose");
    const input = page.getByLabel("Glucose (mg/dl)");
    await input.fill("650");
    await click("Save reading");
    await expect(page.getByRole("alert")).toContainText("40 and 600");
    await input.fill("129");
    await click("Save reading");
    await click("Edit Morning (fasting)");
    await input.fill("111");
    await click("Save changes");
    await expect(page.getByText("111.0", { exact: true })).toBeVisible();
    await click("Delete Morning (fasting)");
    await click("Delete reading");
    await expect(page.getByText(/No readings/)).toBeVisible();
    await click("Sign out");
    await expect(page.getByText("Welcome back")).toBeVisible();
  } finally {
    await db.query("DELETE FROM users WHERE email=$1", [email]);
  }
});
test("demo reports render at desktop and phone widths", async ({ page }) => {
  const capture = async (name) => {
    await expect(page.locator(".trend")).toBeVisible();
    expect(
      await page
        .locator("body")
        .evaluate((el) => el.scrollWidth <= window.innerWidth),
    ).toBe(true);
    if (process.env.CAPTURE === "true")
      await page.screenshot({
        path: "screenshots/" + name + ".jpg",
        quality: 90,
        fullPage: true,
      });
  };
  await page.goto("/");
  await page.getByLabel("Email").fill("demo@example.com");
  await page.getByLabel("Password").fill("SweetDemo42!");
  await page.getByRole("button", { name: "Sign in" }).click();
  const latest = await db.query(
    "SELECT max(day)::text AS day FROM readings JOIN users ON users.id=user_id WHERE email='demo@example.com'",
  );
  await page.getByLabel("Report date").fill(latest.rows[0].day);
  await capture("daily");
  await page.getByText("Month to date").click();
  await expect(page.getByText("Daily average glucose")).toBeVisible();
  await capture("month");
  await page.getByText("Previous month").click();
  await expect(page.getByText("Reading history")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("mobile");
});
