import { test, expect } from "@playwright/test";
import { demoInputs } from "../../src/evaluation/fixtures";
const example =
  "/experiments/d7a0e001-1000-4000-8000-000000000001?run=d7a0e001-1000-4000-8000-000000000101";

test("reviewer walkthrough: branding, overview, report, exports, comparable benchmarks and dates", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".platform-metrics")).toContainText(
    "Mean absolute conversion error",
  );
  const image = page.getByRole("img", { name: "Jurny", exact: true });
  await expect(image).toBeVisible();
  expect(
    await image.evaluate(
      (e: HTMLImageElement) =>
        e.complete && e.naturalWidth === 1418 && e.naturalHeight === 491,
    ),
  ).toBe(true);
  await expect(page).toHaveTitle("Jurny — Experiment Evaluation");
  expect(await page.locator('link[rel="icon"]').getAttribute("href")).toContain(
    "icon.png",
  );
  expect((await request.get("/brand/jurny-logo.png")).ok()).toBe(true);
  const csv = await request.get("/api/examples?format=csv"),
    json = await request.get("/api/examples?format=json");
  expect(await csv.text()).toContain("participants_a");
  expect((await json.json()).length).toBe(6);
  await page.screenshot({
    path: "submission/screenshots/overview.png",
    fullPage: true,
  });
  await page.goto(example);
  await expect(page.locator(".platform-metrics")).toContainText("1.0 pp");
  await expect(page.locator(".arm-summary").first()).toContainText("12.0%");
  await expect(page.locator(".arm-summary").last()).toContainText("17.0%");
  await expect(page.locator(".lift-summary")).toContainText("33.33%");
  await expect(page.locator(".lift-summary")).toContainText("30.77%");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toContain("jurny-report-");
  const report = await request.get(
    "/api/evaluations/d7a0e001-1000-4000-8000-000000000101/export?format=json",
  );
  expect((await report.json()).mock).toBe(true);
  await page.screenshot({
    path: "submission/screenshots/report.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "Experiments", exact: true }).click();
  await page.getByLabel("Search experiments").fill("Simplified checkout");
  await expect(page.locator(".experiment-table tbody tr")).toHaveCount(1);
  await page.getByRole("link", { name: "Benchmarks", exact: true }).click();
  await expect(page.getByText(/4 shared experiments/)).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Configuration comparison",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "submission/screenshots/benchmarks.png",
    fullPage: true,
  });
  await page.getByLabel("From date").fill("2026-11-01");
  await page.getByLabel("To date").fill("2026-11-30");
  await expect(page.getByText(/0 shared experiments/)).toBeVisible();
  await expect(page.getByText(/No comparable common coverage/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("manual experiment validates impossible counts, persists and executes through the stub", async ({
  page,
}) => {
  await page.goto("/experiments/new");
  const name = `Browser manual ${Date.now()}`;
  await page.getByLabel("Experiment name", { exact: true }).fill(name);
  await page
    .getByLabel("Conversion objective", { exact: true })
    .fill("Purchase within seven days");
  await page
    .getByLabel("Product or client context", { exact: true })
    .fill("Fictional online shop testing checkout changes");
  await page
    .getByLabel("Variant A description", { exact: true })
    .fill("Original checkout with four steps");
  await page
    .getByLabel("Variant B description", { exact: true })
    .fill("Simplified checkout with two steps");
  await page.getByLabel("Human participants A", { exact: true }).fill("100");
  await page.getByLabel("Human conversions A", { exact: true }).fill("101");
  await page.getByLabel("Human participants B", { exact: true }).fill("100");
  await page.getByLabel("Human conversions B", { exact: true }).fill("16");
  await page
    .getByRole("button", { name: "Create & evaluate", exact: true })
    .click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Conversions cannot exceed participants" }),
  ).toBeVisible();
  await page.getByLabel("Human conversions A", { exact: true }).fill("12");
  await page
    .getByRole("button", { name: "Create & evaluate", exact: true })
    .click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(page.locator(".run-selection .evaluation-state")).toHaveText(
    "Evaluated",
  );
  await expect(page.locator(".arm-summary").first()).toContainText("12.0%");
  await expect(page.locator(".arm-summary").last()).toContainText("16.0%");
  const url = page.url();
  await page.reload();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  expect(page.url()).toBe(url);
});

test("JSON preview imports a new experiment and explicit failure retries successfully", async ({
  page,
}) => {
  await page.goto("/experiments");
  await page
    .getByRole("button", { name: "Upload experiment", exact: true })
    .click();
  const fixture = { ...demoInputs()[0], name: `Browser JSON ${Date.now()}` };
  await page.getByLabel("Experiment file", { exact: true }).setInputFiles({
    name: "experiment.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify([fixture])),
  });
  await expect(
    page.getByRole("heading", { name: /Validated preview/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Import 1 experiment", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: fixture.name, exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Simulation configuration", { exact: true })
    .selectOption("failure-once");
  await page
    .getByRole("button", { name: "Run evaluation", exact: true })
    .click();
  await expect(
    page.getByText("Simulation needs attention", { exact: true }),
  ).toBeVisible();
  const failedUrl = page.url();
  await page
    .getByRole("button", { name: "Retry failed variants", exact: true })
    .click();
  await expect(page.locator(".run-selection .evaluation-state")).toHaveText(
    "Evaluated",
  );
  expect(page.url()).not.toBe(failedUrl);
  await expect(page.locator(".provenance-banner")).toContainText(
    "Retry preserves completed parent results",
  );
  await expect(
    page.getByText("Simulation needs attention", { exact: true }),
  ).not.toBeVisible();
});

test("CSV upload previews derived rates and rejects malformed input before saving", async ({
  page,
}) => {
  await page.goto("/experiments");
  await page
    .getByRole("button", { name: "Upload experiment", exact: true })
    .click();
  await page.getByLabel("Experiment file").setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("name,name\na,b"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: /duplicate or unknown headers/ }),
  ).toBeVisible();
  const name = `Browser CSV ${Date.now()}`;
  const csv = `name,product_context,conversion_objective,variant_a_description,participants_a,conversions_a,variant_b_description,participants_b,conversions_b\n${name},Fictional store,Purchase,Original checkout,100,12,Simplified checkout,100,16`;
  await page.getByLabel("Experiment file").setInputFiles({
    name: "valid.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(page.getByRole("dialog")).toContainText("12/100 · 12.0%");
  await page
    .getByRole("button", { name: "Import 1 experiment", exact: true })
    .click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Run evaluation", exact: true })
    .click();
  await expect(page.locator(".run-selection .evaluation-state")).toHaveText(
    "Evaluated",
  );
});

test("prediction-only creation and responsive primary pages remain usable", async ({
  page,
}) => {
  await page.goto("/experiments/new");
  const name = `Prediction only ${Date.now()}`;
  await page.getByLabel("Experiment name", { exact: true }).fill(name);
  await page
    .getByLabel("Conversion objective", { exact: true })
    .fill("Purchase within seven days");
  await page
    .getByLabel("Product or client context", { exact: true })
    .fill("Fictional online store");
  await page
    .getByLabel("Variant A description", { exact: true })
    .fill("Original checkout experience");
  await page
    .getByLabel("Variant B description", { exact: true })
    .fill("Alternative checkout experience");
  await page.getByLabel("Human results available", { exact: true }).uncheck();
  await page
    .getByRole("button", { name: "Create & evaluate", exact: true })
    .click();
  await expect(page.locator(".run-selection .evaluation-state")).toHaveText(
    "Prediction only",
  );
  await expect(page.locator(".provenance-banner")).toContainText(
    "no human ground truth",
  );
  for (const width of [390, 900]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of [
      "/",
      "/experiments",
      "/benchmarks",
      example,
      "/experiments/new",
    ]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(example);
  await expect(page.locator(".arm-summary").first()).toContainText("12.0%");
  await expect(page.locator(".rate-pair").first()).toBeInViewport();
  await expect(page.locator(".rate-pair").last()).toBeInViewport();
  await page.screenshot({
    path: "submission/screenshots/mobile-report.png",
    fullPage: true,
  });
});
