import { test, expect } from "./workspace-test";
import type { Page } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

const source = {
  "index.html":
    '<h1 id="heading">Původní přehled</h1><button id="calculate">Spočítat</button><output id="result">0</output><script type="module" src="view.js"></script>',
  "state.js": "export function total() { return 10; }",
  "view.js":
    'import { total } from "./state.js"; document.querySelector("#calculate").onclick = () => { document.querySelector("#result").textContent = String(total()); };',
  "notes.txt": "Původní poznámky",
};

const click = (p: Page, name: string) =>
  p.getByText(name, { exact: true }).filter({ visible: true }).first().click();

const stream = (content: object) => ({
  contentType: "text/event-stream",
  body:
    "data: " +
    JSON.stringify({
      choices: [
        { delta: { content: JSON.stringify(content) }, finish_reason: "stop" },
      ],
      usage: { prompt_tokens: 300, completion_tokens: 65, cost: 0 },
    }) +
    "\n\ndata: [DONE]\n\n",
});

async function startEdit(page: Page, prompt: string) {
  await page.goto("/");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "Fiktivní přehled.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        zipSync(
          Object.fromEntries(
            Object.entries(source).map(([name, text]) => [name, strToU8(text)]),
          ),
        ),
      ),
    });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await click(page, "Pravidla běhu");
  await page.getByLabel("Automaticky pokračovat").check();
  await page.keyboard.press("Escape");
  await click(page, "state.js");
  await click(page, "Do kontextu");
  await click(page, "Zpět do chatu");
  await page.getByLabel("Pracovní režim").selectOption("AGENT");
  await page.locator(".box textarea").fill(prompt);
  await page.getByTitle("Odeslat", { exact: true }).click();
}

test("a single revision-protected proposal moves, adds, removes and edits files with explicit approval", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    expect(body.paid).toBe(false);
    calls.push(body.stage);
    if (body.stage === "edit-plan")
      return route.fulfill(
        stream({
          files: [
            {
              path: "state.js",
              to: "lib/state.js",
              action: "move",
              purpose: "Přesun výpočtu",
            },
            { path: "feature.js", action: "add", purpose: "Nový modul" },
            { path: "view.js", purpose: "Zapojit nový modul do přehledu" },
            {
              path: "notes.txt",
              action: "delete",
              purpose: "Odebrat nepotřebné poznámky",
            },
          ],
        }),
      );
    const { id, rev, path } = JSON.parse(
      body.messages[0].content.split("\n")[0],
    );
    const target = { id, rev, path };
    if (target.path === "feature.js")
      return route.fulfill(
        stream({
          ...target,
          type: "file",
          value:
            'import { total } from "./lib/state.js"; document.querySelector("#heading").textContent = "Výpočet " + total();',
        }),
      );
    return route.fulfill(
      stream({
        ...target,
        type: "replace",
        before: 'document.querySelector("#calculate").onclick',
        value:
          'import "./feature.js"; document.querySelector("#calculate").onclick',
      }),
    );
  });
  await startEdit(
    page,
    "Přesuň výpočet.\nPřidej modul.\nPřidej jej do HTML.\nSmaž poznámky.",
  );
  await click(page, "Zkontrolovat změnu");
  const dialog = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(
    dialog.getByRole("list", { name: "Přesunuté a odebrané soubory" }),
  ).toContainText("state.js → lib/state.js");
  await expect(dialog).toContainText("Odebrat notes.txt");
  await click(page, "Přijmout");
  const approval = page.getByRole("dialog", {
    name: "Potvrdit přesunutí nebo odebrání",
  });
  await expect(approval).toBeVisible();
  await approval
    .getByRole("button", { name: "Potvrdit změny souborů" })
    .click();
  await click(page, "Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByRole("button", { name: "Spočítat" }).click();
  await expect(frame.locator("#result")).toHaveText("10");
  await expect(frame.locator("#heading")).toHaveText("Výpočet 10");
  await page.getByTitle("Zpět", { exact: true }).click();
  await expect(frame.locator("#heading")).toHaveText("Původní přehled");
  expect(calls).toEqual(["edit-plan", "edit-files", "edit-files"]);
});

test("a failed browser check drives one scoped repair and reruns the same suite before approval", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    expect(body.paid).toBe(false);
    calls.push(body.stage);
    if (body.stage === "edit-plan")
      return route.fulfill(
        stream({
          files: [{ path: "view.js", purpose: "Výpočet dvojnásobku" }],
          checks: [
            {
              name: "Dvojnásobek",
              selector: "#result",
              click: "#calculate",
              expected: "20",
              fill: "",
              value: "",
              visible: false,
              restart: false,
            },
          ],
        }),
      );
    const prompt = body.messages[0].content;
    const { id, rev, path } = JSON.parse(prompt.split("\n")[0]);
    const target = { id, rev, path };
    expect(target.path).toBe("view.js");
    if (calls.length > 2) {
      expect(prompt).toContain('"actual":"11"');
      expect(prompt).not.toContain("Neodeslaná poznámka");
      expect(body.image).toBeUndefined();
      expect(prompt).toContain('"expected":"20"');
    }
    return route.fulfill(
      stream({
        ...target,
        type: "replace",
        before: calls.length > 2 ? "total() + 1" : "total()",
        value: calls.length > 2 ? "total() * 2" : "total() + 1",
      }),
    );
  });
  await startEdit(
    page,
    "Uprav zobrazení výsledku v view.js.\nOvěř, že tlačítko zobrazí dvojnásobek.",
  );
  await page.locator(".box textarea").fill("Neodeslaná poznámka");
  await click(page, "Zkontrolovat změnu");
  await click(page, "Ověřit návrh v náhledu");
  await click(page, "Testy aplikace · 1");
  await click(page, "Spustit sadu testů");
  const dialog = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(dialog).toContainText(
    "Selhalo · Dvojnásobek · očekáváno „20“ · skutečnost „11“",
  );
  await click(page, "Připravit opravu testu");
  await expect(dialog).toContainText(
    "Prošlo · Dvojnásobek · očekáváno „20“ · skutečnost „20“",
  );
  await expect(page.locator(".box textarea")).toHaveValue(
    "Neodeslaná poznámka",
  );
  await click(page, "Přijmout");
  await click(page, "Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByRole("button", { name: "Spočítat" }).click();
  await expect(frame.locator("#result")).toHaveText("20");
  expect(calls).toEqual(["edit-plan", "edit-files", "edit-files"]);
});
