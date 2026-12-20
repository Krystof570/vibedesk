import { test, expect } from "./workspace-test";
import type { Page } from "@playwright/test";

const click = (p: Page, name: string) =>
  p.getByText(name, { exact: true }).filter({ visible: true }).first().click();

const catalog = [
  {
    id: "liquid/lfm-3-1.7b:free",
    name: "Liquid",
    free: true,
    pricing: { prompt: "0", completion: "0" },
    context_length: 262144,
    max: 8192,
    params: ["max_tokens", "structured_outputs"],
  },
  {
    id: "nvidia/super:free",
    name: "Nemotron",
    free: true,
    pricing: { prompt: "0", completion: "0" },
    context_length: 262144,
    max: 32768,
    params: ["max_tokens", "structured_outputs"],
  },
];

const fixture = {
  "app.js":
    'document.querySelector("#plus").onclick = () => document.querySelector("#total").textContent = "10";',
  "style.css": "output {color: navy}",
  "index.html":
    '<head><link rel="stylesheet" href="style.css"><script defer src="app.js"></script></head><body><button id="plus">Přidat</button><output id="total">0</output></body>',
};
function sse(text: string, finish = "stop") {
  return {
    contentType: "text/event-stream",
    body:
      "data: " +
      JSON.stringify({
        choices: [{ delta: { content: text }, finish_reason: finish }],
        usage: { prompt_tokens: 120, completion_tokens: 35, cost: 0 },
      }) +
      "\n\ndata: [DONE]\n\n",
  };
}
const pack = (paths: (keyof typeof fixture)[]) =>
  '@@APP {"id":"new","rev":0}\n' +
  paths
    .map((path) => "@@FILE " + path + "\n" + fixture[path] + "\n@@END\n")
    .join("") +
  "@@DONE";

test("stages survive a partial stream and reload; completed files are not regenerated", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "models") return route.fulfill({ json: catalog });
    if (b.action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    expect(b.paid).toBe(false);
    expect(b.model).toBe(catalog[1].id);
    expect(b.messages).toHaveLength(1);
    calls.push(b.stage);
    if (b.stage === "architecture")
      return route.fulfill(
        sse(
          JSON.stringify({
            name: "Project Studio",
            summary: "Rozpočet s tlačítkem a výsledkem.",
            checks: [
              {
                name: "Kliknutím se přičte deset",
                selector: "#total",
                expected: "10",
                click: "#plus",
                fill: "",
                value: "",
                visible: false,
                restart: false,
              },
            ],
            files: [
              {
                path: "index.html",
                purpose: "Vstup",
                needs: ["app.js", "style.css"],
              },
              { path: "app.js", purpose: "Logika", needs: [] },
              { path: "style.css", purpose: "Vzhled", needs: [] },
            ],
          }),
        ),
      );
    if (calls.length === 2)
      return route.fulfill(sse(pack(["app.js", "style.css"])));
    if (calls.length === 3)
      return route.fulfill(
        sse('@@APP {"id":"new","rev":0}\n@@FILE index.html\n<p>', "length"),
      );
    expect(b.messages[0].content).toContain("Relevantní hotové závislosti");
    return route.fulfill(sse(pack(["index.html"])));
  });
  await page.goto("/");
  await page.locator(".model").click();
  await page.getByLabel("Směrování").selectOption("Auto");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await click(page, "Pravidla běhu");
  await page.getByLabel("Automaticky pokračovat").check();
  await page.keyboard.press("Escape");
  await page.getByLabel("Pracovní režim").selectOption("AGENT");
  await page
    .locator(".box textarea")
    .fill("Vytvoř komplexní aplikaci Project Studio s dashboardem a výpočtem.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(
    page
      .getByText("Vyčerpán limit tokenů včetně uvažování.", { exact: true })
      .first(),
  ).toBeVisible();
  expect(calls).toEqual(["architecture", "files", "files"]);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await page
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("Uložené soubory · 2/3");
  await click(page, "Pokračovat v úkolu");
  await click(page, "Zkontrolovat změnu");
  const dialog = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(dialog).toContainText("app.js");
  await expect(dialog).toContainText("style.css");
  await click(page, "Ověřit návrh v náhledu");
  await click(page, "Testy aplikace · 1");
  await click(page, "Spustit sadu testů");
  await expect(
    dialog.getByText(/Prošlo · Kliknutím se přičte deset/),
  ).toBeVisible();
  await click(page, "Odmítnout");
  await page
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await click(page, "Pokračovat v úkolu");
  await expect(dialog).toContainText("style.css");
  await click(page, "Přijmout");
  await click(page, "Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByRole("button", { name: "Přidat" }).click();
  await expect(frame.locator("#total")).toHaveText("10");
  expect(calls).toEqual(["architecture", "files", "files", "files"]);
});

test("saved browser tests use temporary storage, report actual values, and survive application reload", async ({
  page,
}) => {
  await page.route("**/api", (route) => {
    if (route.request().postDataJSON().action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    return route.fulfill(
      sse(
        JSON.stringify({
          type: "file",
          id: "new",
          rev: 0,
          name: "Test ceny",
          path: "index.html",
          value:
            '<input id="qty"><button id="run">Spočítat</button><output id="sum"></output><script>const out = document.querySelector("#sum"); out.textContent = localStorage.getItem("test") || "0"; document.querySelector("#run").onclick = () => { const val = Number(document.querySelector("#qty").value) * 2; out.textContent = val; localStorage.setItem("test", val); };</script>',
        }),
      ),
    );
  });
  await page.goto("/");
  await page.locator(".box textarea").fill("Připrav výpočet.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await click(page, "Zkontrolovat změnu");
  await click(page, "Přijmout");
  await click(page, "Náhled");
  await click(page, "Testy aplikace · 0");
  await page.getByLabel("Název testu").fill("Násobení");
  await page.getByLabel("Selektor kontroly").fill("#sum");
  await page.getByLabel("Očekávaná hodnota testu").fill("10");
  await page.getByLabel("Vyplnit selektor").fill("#qty");
  await page.getByLabel("Testovací vstup").fill("5");
  await page.getByLabel("Kliknout na selektor").fill("#run");
  await click(page, "Uložit test");
  await page.getByLabel("Název testu").fill("Obnova");
  await page.getByLabel("Selektor kontroly").fill("#sum");
  await page.getByLabel("Očekávaná hodnota testu").fill("10");
  await page.getByLabel("Před krokem obnovit náhled").check();
  await click(page, "Uložit test");
  await page.getByLabel("Název testu").fill("Nesplněné očekávání");
  await page.getByLabel("Selektor kontroly").fill("#sum");
  await page.getByLabel("Očekávaná hodnota testu").fill("14");
  await click(page, "Uložit test");
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await click(page, "Náhled");
  await click(page, "Testy aplikace · 3");
  await click(page, "Spustit sadu testů");
  await expect(page.getByText(/Prošlo · Násobení/)).toBeVisible();
  await expect(page.getByText(/Prošlo · Obnova/)).toBeVisible();
  await expect(
    page.getByText(
      /Selhalo · Nesplněné očekávání · očekáváno „14“ · skutečnost „10“/,
    ),
  ).toBeVisible();
  await expect(
    page.frameLocator('iframe[title="Živý náhled"]').locator("#sum"),
  ).toHaveText("0");
});
