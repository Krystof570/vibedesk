import { test, expect } from "./workspace-test";
import type { Page } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { readFile } from "node:fs/promises";

const click = (p: Page, name: string) =>
  p.getByText(name, { exact: true }).filter({ visible: true }).first().click();

const source = {
  "index.html":
    '<h1 id="heading">Původní přehled</h1><input id="amount" type="number" value="5"><button id="calculate">Spočítat</button><output id="result">0</output><script src="logic.js"></script><script src="view.js"></script>',
  "logic.js": "function multiply(amount) { return amount * 2; }",
  "view.js":
    'document.querySelector("#calculate").onclick = () => { const result = multiply(Number(document.querySelector("#amount").value)); document.querySelector("#result").textContent = String(result); };',
};
const archive = Buffer.from(
  zipSync(
    Object.fromEntries(
      Object.entries(source).map(([name, text]) => [name, strToU8(text)]),
    ),
  ),
);
async function setup(p: Page) {
  await p.goto("/");
  await p.locator('input[type="file"]').first().setInputFiles({
    name: "Fiktivní rozpočet.zip",
    mimeType: "application/zip",
    buffer: archive,
  });
  await expect(p.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await p.keyboard.press("Escape");
}

const response = (content: string, finish = "stop") => ({
  contentType: "text/event-stream",
  body:
    "data: " +
    JSON.stringify({
      choices: [{ delta: { content }, finish_reason: finish }],
      usage: { prompt_tokens: 300, completion_tokens: 65, cost: 0 },
    }) +
    "\n\ndata: [DONE]\n\n",
});

test("agent edits an imported app in steps, resumes after reload, tests the draft and keeps undo", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    expect(b.paid).toBe(false);
    expect(b.messages).toHaveLength(1);
    const prompt = b.messages[0].content;
    calls.push(b.stage);
    if (b.stage === "edit-plan") {
      expect(prompt).toContain('"path":"logic.js"');
      expect(prompt).toContain('"path":"view.js"');
      expect(prompt).not.toContain(
        'document.querySelector("#calculate").onclick',
      );
      return route.fulfill(
        response(
          JSON.stringify({
            files: [
              {
                path: "logic.js",
                purpose: "Výpočet trojnásobku",
                requirements: ["P001"],
              },
              {
                path: "index.html",
                purpose: "Přehled úprav",
                requirements: ["P002"],
              },
            ],
            checks: [
              {
                name: "Trojnásobek na mobilu",
                selector: "#result",
                click: "#calculate",
                expected: "15",
                fill: "",
                value: "",
                visible: false,
                restart: false,
                width: 375,
              },
            ],
          }),
        ),
      );
    }
    const selected = JSON.parse(prompt.split("\n")[0]);
    const path = calls.length === 2 ? "logic.js" : "index.html";
    expect(selected.path).toBe(path);
    expect(prompt).toContain(calls.length === 2 ? "P001" : "P002");
    if (calls.length === 3)
      return route.fulfill(
        response('{"type":"replace","path":"index.html"', "length"),
      );
    return route.fulfill(
      response(
        JSON.stringify({
          type: "replace",
          id: selected.id,
          rev: selected.rev,
          path,
          before: path === "logic.js" ? "amount * 2" : "Původní přehled",
          value: path === "logic.js" ? "amount * 3" : "Nový přehled",
        }),
      ),
    );
  });
  await setup(page);
  await page
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await click(page, "Pravidla běhu");
  await page.getByLabel("Automaticky pokračovat").check();
  await page.getByLabel(/Povolit ověřené lokální úpravy/).check();
  await page.keyboard.press("Escape");
  await click(page, "logic.js");
  await click(page, "Do kontextu");
  await click(page, "Zpět do chatu");
  await page.getByLabel("Pracovní režim").selectOption("AGENT");
  await page
    .locator(".box textarea")
    .fill("Změň výpočet na trojnásobek.\nPoužij titulek Nový přehled.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(
    page
      .getByText("Vyčerpán limit tokenů včetně uvažování.", { exact: true })
      .first(),
  ).toBeVisible();
  expect(calls).toEqual(["edit-plan", "edit-files", "edit-files"]);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await page
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "1 rozpracovaných souborů z 2",
  );
  await click(page, "Pokračovat v úkolu");
  await click(page, "Zkontrolovat změnu");
  const dialog = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(dialog).toContainText("logic.js");
  await expect(
    dialog.locator(".add").filter({ hasText: "Nový přehled" }),
  ).toBeVisible();
  await click(page, "Ověřit návrh v náhledu");
  await click(page, "Testy aplikace · 1");
  await click(page, "Spustit sadu testů");
  await expect(
    dialog.getByText(/Prošlo · Trojnásobek na mobilu/),
  ).toBeVisible();
  await click(page, "Přijmout");
  await click(page, "Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByRole("button", { name: "Spočítat" }).click();
  await expect(frame.locator("#result")).toHaveText("15");
  await page.getByTitle("Zpět", { exact: true }).click();
  await frame.getByRole("button", { name: "Spočítat" }).click();
  await expect(frame.locator("#result")).toHaveText("10");
  expect(calls).toEqual([
    "edit-plan",
    "edit-files",
    "edit-files",
    "edit-files",
  ]);
});

test("project knowledge finds symbol occurrences and keeps editable memory after reload", async ({
  page,
}) => {
  await setup(page);
  await click(page, "Nástroje Pro");
  await page.locator(".menu button").filter({ hasText: "Znalosti" }).click();
  await page.getByLabel("Aplikace v místním indexu").selectOption({ index: 1 });
  await page
    .getByPlaceholder("Hledat místně v obsahu projektu")
    .fill("multiply");
  await page.getByLabel("Všechny výskyty přesného názvu").check();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("2 výskytů");
  await expect(dialog.getByText("logic.js · řádek 1")).toBeVisible();
  await expect(dialog.getByText("view.js · řádek 1")).toBeVisible();
  await click(page, "Účel, rozhodnutí a další poznámky");
  await page
    .getByLabel("Účel projektu")
    .fill("Fiktivní výpočty a firemní přehled.");
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await click(page, "Nástroje Pro");
  await page.locator(".menu button").filter({ hasText: "Znalosti" }).click();
  await click(page, "Účel, rozhodnutí a další poznámky");
  await expect(page.getByLabel("Účel projektu")).toHaveValue(
    "Fiktivní výpočty a firemní přehled.",
  );
});

test("5,000-word document keeps all other sections and exports readable DOCX and PDF", async ({
  page,
}) => {
  const chapters = Array.from(
    { length: 12 },
    (_, i) =>
      "# Kapitola " +
      (i + 1) +
      "\n\n" +
      "Fiktivní záznam popisuje kontrolu projektových podkladů a přípravu oborových přehledů. ".repeat(
        48,
      ) +
      "\n\n| Pole | Hodnota |\n| --- | --- |\n| Kapitola | " +
      (i + 1) +
      " |",
  );
  const original =
    chapters.join("\n\n") + "\n\n## Kontrola\n\nZáloha má týdenní interval.";
  expect(original.trim().split(/\s+/).length).toBeGreaterThan(5000);
  let calls = 0;
  await page.route("**/api", (route) => {
    if (route.request().postDataJSON().action === "chat") calls++;
    return route.fulfill({ json: { ai: true, auth: true } });
  });
  await page.goto("/");
  await click(page, "Dokument");
  const paper = page.locator(".paper");
  await paper.fill(original);
  await click(page, "Do kontextu");
  await click(page, "Zpět do chatu");
  await page
    .locator(".box textarea")
    .fill(
      "Změň text „Záloha má týdenní interval.“ na „Záloha má denní interval.“.",
    );
  await page.getByTitle("Odeslat", { exact: true }).click();
  await click(page, "Zkontrolovat změnu");
  await click(page, "Přijmout");
  const expected = original.replace(
    "Záloha má týdenní interval.",
    "Záloha má denní interval.",
  );
  await expect(paper).toHaveValue(expected);
  expect(calls).toBe(0);
  const [exported] = await Promise.all([
    page.waitForEvent("download"),
    click(page, "DOCX"),
  ]);
  const doc = strFromU8(
    unzipSync(await readFile((await exported.path())!))["word/document.xml"],
  );
  expect(doc.match(/<w:tbl>/g)).toHaveLength(12);
  expect(doc).toContain("Záloha má denní interval.");
  await click(page, "Náhled");
  const printed = await page.pdf();
  expect(printed.subarray(0, 4).toString()).toBe("%PDF");
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "Fiktivní dokument.pdf",
    mimeType: "application/pdf",
    buffer: printed,
  });
  await expect(page.locator(".paper")).toHaveValue(/Záloha má denní interval/, {
    timeout: 15000,
  });
  await expect(page.locator(".paper")).toHaveValue(/Kapitola 12/);
});
