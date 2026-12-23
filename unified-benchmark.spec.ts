import { test, expect } from "./workspace-test";
import type { Page } from "@playwright/test";
import { strToU8, strFromU8, zipSync, unzipSync } from "fflate";
import { readFile } from "node:fs/promises";

const click = (p: Page, name: string) =>
  p.getByText(name, { exact: true }).filter({ visible: true }).first().click();

test("large synthetic repository routes only relevant source and can undo the new module", async ({
  page,
}) => {
  const unrelated = Object.fromEntries(
    Array.from({ length: 50 }, (_, index) => [
      "fixtures/workspace-" + index + ".js",
      Array.from(
        { length: 202 },
        (_, row) => "export const inactiveFixture" + row + " = " + index + ";",
      ).join("\n"),
    ]),
  );
  const files = {
    ...unrelated,
    "index.html":
      '<h1>Ceník</h1><button id="calculate">Spočítat</button><output id="result">0</output><script type="module" src="view.js"></script>',
    "logic.js": "export const calculatePrice = (qty) => qty * 5;",
    "view.js":
      'import { calculatePrice } from "./logic.js"; document.querySelector("#calculate").onclick = () => { document.querySelector("#result").textContent = String(calculatePrice(4)); };',
  };
  expect(Object.keys(files)).toHaveLength(53);
  expect(
    Object.values(files).reduce((n, file) => n + file.split("\n").length, 0),
  ).toBeGreaterThan(10000);
  const inputSizes: number[] = [];
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    expect(body.paid).toBe(false);
    const input = body.messages[0].content;
    expect(input).not.toContain("export const inactiveFixture");
    inputSizes.push(input.length);
    let response: object;
    if (body.stage === "edit-plan") {
      expect(input).toContain('"path":"logic.js"');
      expect(input).toContain('"path":"view.js"');
      response = {
        files: [
          { path: "rates.js", action: "add", purpose: "Oddělit sazby" },
          { path: "logic.js", purpose: "Použít konstantu pro výpočet ceny" },
          { path: "index.html", purpose: "Přesný nadpis" },
        ],
      };
    } else {
      const { id, rev, path } = JSON.parse(input.split("\n")[0]);
      response =
        path === "rates.js"
          ? { id, rev, path, type: "file", value: "export const rate = 7;" }
          : path === "logic.js"
            ? {
                id,
                rev,
                path,
                type: "replace",
                before: files["logic.js"],
                value:
                  'import { rate } from "./rates.js"; export const calculatePrice = (qty) => qty * rate;',
              }
            : {
                id,
                rev,
                path,
                type: "replace",
                before: "Ceník",
                value: "Nový ceník",
              };
    }
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [
            {
              delta: { content: JSON.stringify(response) },
              finish_reason: "stop",
            },
          ],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  const began = Date.now();
  await page.goto("/");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "Fiktivní moduly.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        zipSync(
          Object.fromEntries(
            Object.entries(files).map(([name, text]) => [name, strToU8(text)]),
          ),
        ),
      ),
    });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  const importedMs = Date.now() - began;
  await page.getByRole("button", { name: /Agent Studio/ }).click();
  await click(page, "Pravidla běhu");
  await page.getByLabel("Automaticky pokračovat").check();
  await page.keyboard.press("Escape");
  await page.getByPlaceholder("Hledat v kódu").fill("logic.js");
  await click(page, "logic.js");
  await click(page, "Do kontextu");
  await click(page, "Zpět do chatu");
  await page.getByLabel("Pracovní režim").selectOption("AGENT");
  await page
    .locator(".box textarea")
    .fill(
      "Vytvoř rates.js pro sazbu 7.\nPoužij ji v logic.js.\nUprav nadpis na Nový ceník.",
    );
  await page.getByTitle("Odeslat", { exact: true }).click();
  await click(page, "Zkontrolovat změnu");
  await click(page, "Přijmout");
  await click(page, "Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByRole("button", { name: "Spočítat" }).click();
  await expect(frame.locator("#result")).toHaveText("28");
  await expect(frame.getByRole("heading")).toHaveText("Nový ceník");
  await page.getByTitle("Zpět", { exact: true }).click();
  await expect(frame.getByRole("heading")).toHaveText("Ceník");
  await expect(page.locator('iframe[title="Živý náhled"]')).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await frame.getByRole("button", { name: "Spočítat" }).click();
  await expect(frame.locator("#result")).toHaveText("20");
  expect(inputSizes).toHaveLength(4);
  console.log(
    JSON.stringify({
      benchmark: "C",
      provider: "simulated",
      files: 53,
      lines: 10103,
      importedMs,
      inputSizes,
      totalMs: Date.now() - began,
    }),
  );
});

test("ten exact Czech edits preserve a long document, including twelve exported tables and history", async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  let requests = 0;
  await page.route("**/api", (route) => {
    if (route.request().postDataJSON().action === "chat") requests++;
    return route.fulfill({ json: { ai: true, auth: true } });
  });
  const original = [
    "# Fiktivní provozní dokumentace",
    ...Array.from(
      { length: 12 },
      (_, i) =>
        "## Kapitola " +
        (i + 1) +
        "\n\n" +
        "Jedinečná poznámka " +
        (i + 1) +
        ": základní lhůta.\n\n" +
        "Fiktivní evidence popisuje kontrolu a předání práce jednotlivých týmů. ".repeat(
          53,
        ) +
        "\n\n| Kontrola | Stav |\n| --- | --- |\n| Předání | Naplánováno |",
    ),
  ].join("\n\n");
  const words = original.trim().split(/\s+/).length;
  expect(words).toBeGreaterThan(5000);
  const began = Date.now();
  await page.goto("/");
  await click(page, "Dokument");
  await page.locator(".paper").fill(original);
  let expected = original;
  let previous = original;
  for (let i = 1; i <= 10; i++) {
    await click(page, "Do kontextu");
    await click(page, "Zpět do chatu");
    const old = "Jedinečná poznámka " + i + ": základní lhůta.";
    const next = "Jedinečná poznámka " + i + ": aktualizovaná lhůta.";
    await page
      .locator(".box textarea")
      .fill("Změň text „" + old + "“ na „" + next + "“.");
    await page.getByTitle("Odeslat", { exact: true }).click();
    await click(page, "Zkontrolovat změnu");
    await click(page, "Přijmout");
    previous = expected;
    expected = expected.replace(old, next);
    await expect(page.locator(".paper")).toHaveValue(expected);
  }
  await page.getByTitle("Zpět", { exact: true }).click();
  await expect(page.locator(".paper")).toHaveValue(previous);
  await page.getByTitle("Znovu", { exact: true }).click();
  await expect(page.locator(".paper")).toHaveValue(expected);
  const [docx] = await Promise.all([
    page.waitForEvent("download"),
    click(page, "DOCX"),
  ]);
  const bytes = await readFile((await docx.path())!);
  const xml = strFromU8(unzipSync(bytes)["word/document.xml"]);
  expect(xml.match(/<w:tbl>/g)).toHaveLength(12);
  for (let i = 1; i <= 10; i++)
    expect(xml).toContain("Jedinečná poznámka " + i + ": aktualizovaná lhůta.");
  const secondary = await context.newPage();
  await secondary.goto("/");
  await secondary.locator("input[type=file]").first().setInputFiles({
    name: "Fiktivní dokument.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: bytes,
  });
  await expect(secondary.locator(".paper")).toHaveValue(
    /Jedinečná poznámka 10: aktualizovaná lhůta/,
  );
  await expect(secondary.locator(".paper")).toHaveValue(/Kapitola 12/);
  expect(requests).toBe(0);
  console.log(
    JSON.stringify({
      benchmark: "D",
      words,
      edits: 10,
      tables: 12,
      requests,
      totalMs: Date.now() - began,
    }),
  );
});

test("a malformed model catalogue keeps the model dialog and the chat usable", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route("**/api", (route) =>
    route.fulfill({ json: { auth: true, ai: true } }),
  );
  await page.goto("/");
  await page.getByTitle("Free only", { exact: true }).click();
  await expect(page.getByRole("dialog", { name: "AI modely" })).toBeVisible();
  await expect(
    page.getByText("Katalog modelů je nedostupný. Zkus okno otevřít znovu.", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".box textarea")).toBeEditable();
  expect(pageErrors).toEqual([]);
});
