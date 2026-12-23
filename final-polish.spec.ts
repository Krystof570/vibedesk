import { readFile } from "node:fs/promises";
import ExcelJS from "exceljs";
import { strToU8, unzipSync, zipSync } from "fflate";
import { test, expect } from "./workspace-test";

const saved = (page: import("@playwright/test").Page) =>
  expect(page.locator("footer")).toContainText("Uloženo lokálně");

test("local editors open and save when the service status is unavailable", async ({
  page,
}) => {
  await page.route("**/api", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText(/Spojení se serverem selhalo/)).toBeVisible();
  await page.getByText("Dokument", { exact: true }).click();
  await page.locator(".paper").fill("Místní rozepsaný dokument");
  await saved(page);
  await page.reload();
  await expect(page.locator(".paper")).toHaveValue("Místní rozepsaný dokument");
});

test("restoring a backup clears the editor redo stack for identical project IDs", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Dokument", { exact: true }).click();
  const paper = page.locator(".paper");
  await paper.fill("Text zálohy");
  await saved(page);
  await page.getByText("Nastavení", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Stáhnout zálohu", exact: true })
    .click();
  const bytes = await readFile(await (await download).path());
  await page.keyboard.press("Escape");
  await paper.fill("Pozdější koncept");
  await page.getByTitle("Zpět", { exact: true }).click();
  await expect(page.getByTitle("Znovu", { exact: true })).toBeEnabled();

  await page.getByText("Nastavení", { exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "Záloha.json",
    mimeType: "application/json",
    buffer: bytes,
  });
  await expect(paper).toHaveValue("Text zálohy");
  await expect(page.getByTitle("Znovu", { exact: true })).toBeDisabled();
  await saved(page);
  await page.reload();
  await expect(paper).toHaveValue("Text zálohy");
});

test("a delayed model catalogue cannot appear under a different provider", async ({
  page,
}) => {
  let release!: () => void;
  let waiting = false;
  const earlier = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    await page.route("**/api", async (route) => {
      const body = route.request().postDataJSON();
      if (body.action !== "models")
        return route.fulfill({
          json: {
            ai: true,
            auth: true,
            providers: [
              { name: "OpenRouter", env: "OPENROUTER", enabled: true },
              { name: "Ollama", env: "OLLAMA", enabled: true },
            ],
          },
        });
      const router = body.provider === "OpenRouter";
      if (router) {
        waiting = true;
        await earlier;
      }
      await route
        .fulfill({
          json: [
            {
              id: router ? "old" : "local",
              name: router ? "Původní katalog" : "Místní model",
              free: true,
              context_length: 32000,
            },
          ],
        })
        .catch(() => {});
    });
    await page.goto("/");
    await page.getByTitle("Free only").click();
    await expect.poll(() => waiting).toBe(true);
    await page.getByRole("button", { name: /změnit službu/ }).click();
    await page
      .locator("article")
      .filter({
        has: page.getByRole("heading", { name: "Ollama", exact: true }),
      })
      .getByRole("button", { name: "Vybrat model" })
      .click();
    await expect(
      page.getByRole("button", { name: /^Místní model/ }),
    ).toBeVisible();
    const returned = page
      .waitForResponse(
        (response) =>
          response.request().postDataJSON()?.provider === "OpenRouter",
        { timeout: 1000 },
      )
      .catch(() => undefined);
    release();
    await returned;
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    await expect(
      page.getByRole("button", { name: /^Místní model/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Původní katalog/ }),
    ).toHaveCount(0);
  } finally {
    release();
  }
});

test("XLSX preserves text identifiers and numeric cells on export", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Adresy.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Kód,Počet\n00125,12"),
  });
  await expect(page.getByLabel("A2", { exact: true })).toHaveValue("00125");
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "XLSX", exact: true }).click();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(await (await download).path());
  const sheet = workbook.worksheets[0];
  expect(sheet.getCell("A2").value).toBe("00125");
  expect(sheet.getCell("B2").value).toBe(12);
});

test("damaged ZIP and JSON leave the workspace intact and a later ZIP round trip works", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/");
  await page.locator(".box textarea").fill("Rozpracovaný chat");
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({
    name: "Rozbitý.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("Neúplný soubor"),
  });
  await expect(page.getByText(/ZIP se nepodařilo načíst/)).toBeVisible();
  await page.getByText("Nastavení", { exact: true }).click();
  await input.setInputFiles({
    name: "Rozbitá.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(page.getByText(/Zálohu se nepodařilo načíst/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".box textarea")).toHaveValue("Rozpracovaný chat");
  const files = { "index.html": strToU8("<h1>Ukázka projektu</h1>") };
  let archive = Buffer.from(zipSync(files));
  for (let i = 0; i < 2; i++) {
    await input.setInputFiles({
      name: "Ukázka.zip",
      mimeType: "application/zip",
      buffer: archive,
    });
    await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
    await page.keyboard.press("Escape");
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: "ZIP", exact: true }).click();
    archive = await readFile(await (await downloaded).path());
    expect(unzipSync(archive)).toEqual(files);
  }
  expect(pageErrors).toEqual([]);
});

test("valid XLSX sheets survive a name requiring a local fallback", async ({
  page,
}) => {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Doklad.Září").getCell("A1").value = "První list";
  workbook.addWorksheet("List1").getCell("A1").value = "Původní List1";
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Dva listy.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
  });
  const context = page.getByRole("dialog", { name: "Kontext" });
  await expect(context).toBeVisible();
  await page.keyboard.press("Escape");
  const a1 = page.getByLabel("A1", { exact: true });
  await expect(a1).toHaveValue("První list");
  await page.getByRole("button", { name: "List1", exact: true }).click();
  await expect(a1).toHaveValue("Původní List1");
});

test("repeated invalid PDF imports release the worker before a valid retry", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "S čím ti dnes pomůžu?" }),
  ).toBeVisible();
  const workerCount = page.workers().length;
  const input = page.locator('input[type="file"]');
  for (let i = 0; i < 2; i++) {
    await input.setInputFiles({
      name: "Poškozené.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n%%EOF"),
    });
    await expect(page.getByText(/PDF se nepodařilo načíst/)).toBeVisible();
    await expect.poll(() => page.workers().length).toBe(workerCount);
    await page.getByRole("button", { name: "Zavřít oznámení" }).click();
  }
  const fixture = await context.newPage();
  await fixture.setContent("<h1>Import po chybě</h1>");
  const bytes = await fixture.pdf();
  await fixture.close();
  await input.setInputFiles({
    name: "Čitelný.pdf",
    mimeType: "application/pdf",
    buffer: bytes,
  });
  await expect(page.locator(".paper")).toHaveValue(/Import po chybě/);
  await expect.poll(() => page.workers().length).toBe(workerCount);
});

test("malformed model data keeps the partial answer available after reload", async ({
  page,
}) => {
  await page.route("**/api", (route) => {
    if (route.request().postDataJSON().action !== "chat")
      return route.fulfill({ json: { auth: true, ai: true } });
    return route.fulfill({
      contentType: "text/event-stream",
      body: 'data: {"choices":[{"delta":{"content":"První část odpovědi"}}]}\n\ndata: []\n\ndata: [DONE]\n\n',
    });
  });
  await page.goto("/");
  await page.locator(".box textarea").fill("Pokračování příběhu");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(
    page.getByText("Neplatná událost SSE.", { exact: true }),
  ).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Pokračovat v generování" }),
  ).toBeVisible();
  await expect(page.locator(".result pre")).toContainText(
    "První část odpovědi",
  );
});

test("rapid PPTX clicks share a single load and a failed load can be retried", async ({
  page,
}) => {
  let assetCalls = 0;
  let proceed!: () => void;
  const delayed = new Promise<void>((resolve) => {
    proceed = resolve;
  });
  try {
    await page.route("**/pptx.js", async (route) => {
      if (++assetCalls === 1) return route.abort();
      await delayed;
      return route.continue();
    });
    await page.goto("/");
    await page.getByText("Dokument", { exact: true }).click();
    await page.locator(".paper").fill("# První snímek\nText");
    await page.getByRole("button", { name: "Snímky", exact: true }).click();
    const exportButton = page.getByRole("button", {
      name: "PPTX",
      exact: true,
    });
    await exportButton.click();
    await expect(page.getByText(/Export PPTX se nenačetl/)).toBeVisible();

    const download = page.waitForEvent("download");
    await exportButton.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    await expect(
      page.getByRole("button", { name: "Exportuji…" }),
    ).toBeDisabled();
    await expect.poll(() => assetCalls).toBe(2);
    proceed();
    const pptx = unzipSync(await readFile(await (await download).path()));
    expect(pptx["ppt/slides/slide1.xml"]).toBeDefined();
    expect(assetCalls).toBe(2);
  } finally {
    proceed();
  }
});

test("a removed document can be restored from its automatic recovery point", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Dokument", { exact: true }).click();
  await page.locator(".paper").fill("Důležitý text");
  await saved(page);
  await page
    .locator("aside")
    .getByRole("button", { name: "Dokumenty" })
    .click();
  await page.getByRole("button", { name: "Odstranit Nový dokument" }).click();
  await page
    .getByRole("dialog", { name: "Odstranit položku" })
    .getByRole("button", { name: "Odstranit", exact: true })
    .click();
  await expect(page.locator(".paper")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Nástroje Pro" }).click();
  await page.getByRole("button", { name: "Body obnovy", exact: true }).click();
  await page.locator("summary").filter({ hasText: "Před odstraněním · Nový dokument" }).click();
  await page
    .getByRole("button", { name: "Obnovit položku", exact: true })
    .click();
  await expect(page.locator(".paper")).toHaveValue("Důležitý text");
  await saved(page);
});

test("on narrow mobile a new user can open the demo and return to the original workspace", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Nastavit AI", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Vyzkoušet ukázku", exact: true })
    .click();
  await expect(page.locator("header")).toContainText(
    "Business Workspace · ukázka",
  );
  await page
    .locator("header")
    .getByRole("button", { name: /Business Workspace/ })
    .click();
  await page
    .getByRole("dialog", { name: "Projekty" })
    .getByRole("button", { name: "Osobní prostor", exact: true })
    .click();
  await page.getByText("Dokument", { exact: true }).click();
  await page.locator(".paper").fill("Mobilní poznámka");
  await saved(page);
  expect(errors).toEqual([]);
});

test("imported preview blocks third-party image loads in its opaque frame", async ({
  page,
}) => {
  let externalRequests = 0;
  await page.route("https://example.invalid/**", async (route) => {
    externalRequests++;
    await route.abort();
  });
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Ukázka se vzdálenou fotografií.html",
    mimeType: "text/html",
    buffer: Buffer.from(
      '<h1>Ukázka</h1><img src="https://example.invalid/photo.png" alt="Vzdálená fotografie">',
    ),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Náhled", { exact: true }).click();
  const iframe = page.locator('iframe[title="Živý náhled"]');
  await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
  const photo = page
    .frameLocator('iframe[title="Živý náhled"]')
    .getByRole("img", { name: "Vzdálená fotografie" });
  await expect
    .poll(() =>
      photo.evaluate((img: HTMLImageElement) => [
        img.complete,
        img.naturalWidth,
      ]),
    )
    .toEqual([true, 0]);
  expect(externalRequests).toBe(0);
});

test("oversized image and document imports leave a saved draft untouched", async ({
  page,
}) => {
  await page.goto("/");
  const draft = page.locator(".box textarea");
  await draft.fill("Tuto práci zachovej");
  await saved(page);
  const input = page.locator('input[type="file"]');
  const bytes = Buffer.alloc(8000001, 32);
  await input.setInputFiles({
    name: "Fotografie.png",
    mimeType: "image/png",
    buffer: bytes,
  });
  await expect(page.getByText(/8 MB/)).toBeVisible();
  await page.getByRole("button", { name: "Zavřít oznámení" }).click();
  await input.setInputFiles({
    name: "Dlouhý dokument.txt",
    mimeType: "text/plain",
    buffer: bytes,
  });
  await expect(page.getByText("Limit 8 MB", { exact: true })).toBeVisible();
  await page.reload();
  await expect(draft).toHaveValue("Tuto práci zachovej");
});
