import { test, expect } from "./workspace-test";
import type { Page } from "@playwright/test";

const click = (p: Page, name: string) =>
  p.getByText(name, { exact: true }).filter({ visible: true }).first().click();
const send = async (p: Page, text: string) => {
  await p.locator(".box textarea").fill(text);
  await p.getByTitle("Odeslat", { exact: true }).click();
};
async function setup(p: Page, source: string) {
  let requests = 0;
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action !== "chat")
      return route.fulfill({ json: { ai: true, auth: true } });
    requests++;
    expect(b.paid).toBe(false);
    const op = {
      id: "new",
      rev: 0,
      name: "Fiktivní rozpočet",
      type: "file",
      path: "index.html",
      value: source,
    };
    const packet = {
      choices: [
        { delta: { content: JSON.stringify(op) }, finish_reason: "stop" },
      ],
    };
    return route.fulfill({
      contentType: "text/event-stream",
      body: "data: " + JSON.stringify(packet) + "\n\ndata: [DONE]\n\n",
    });
  });
  await p.goto("/");
  await send(p, "Připrav testovací aplikaci.");
  await click(p, "Zkontrolovat změnu");
  await click(p, "Přijmout");
  return () => requests;
}

test("ten exact Czech edits change one word at a time, require diff approval, and never call AI", async ({
  page,
}) => {
  test.setTimeout(65000);
  const original =
    '<h1>Výdaje</h1>\n<label>Partka (Kč) <input type="number"></label>\n<footer>Nezměněná část</footer>';
  const requests = await setup(page, original);
  let current = "Partka";
  for (const word of [
    "Částka",
    "Výdaj",
    "Cena",
    "Hodnota",
    "Rozpočet",
    "Limit",
    "Zůstatek",
    "Úspora",
    "Příjem",
    "Částka",
  ]) {
    await click(page, "Do kontextu");
    await click(page, "Zpět do chatu");
    await send(page, `Změň text „${current} (Kč)“ na „${word} (Kč)“.`);
    await click(page, "Zkontrolovat změnu");
    const dialog = page.getByRole("dialog", { name: "Návrh změny" });
    await expect(dialog.locator(".del")).toContainText(current + " (Kč)");
    await expect(dialog.locator(".add")).toContainText(word + " (Kč)");
    await click(page, "Přijmout");
    current = word;
  }
  expect(requests()).toBe(1);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await expect(page.locator(".cm-content .cm-line")).toHaveText(
    original.replace("Partka", "Částka").split("\n"),
  );
  await page.getByTitle("Zpět", { exact: true }).click();
  await expect(page.locator(".cm-content .cm-line")).toHaveText(
    original.replace("Partka", "Příjem").split("\n"),
  );
});

test("opt-in preview data survives restart and reload, passes functional checks, and can be cleared", async ({
  page,
}) => {
  await setup(
    page,
    `<!doctype html><button id="add">Přidat</button><output id="sum"></output>
<script>
const out = document.querySelector("#sum");
function render(){out.textContent = localStorage.getItem("test-total") || "0";}
document.querySelector("#add").onclick = () => {
  localStorage.setItem("test-total", String(Number(out.textContent) + 10));
  render();
};
render();
</script>`,
  );
  await click(page, "Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await page.evaluate(() =>
    localStorage.setItem("test-parent-marker", "parent"),
  );
  await page.getByRole("checkbox", { name: "Ukládat data náhledu" }).check();
  await click(page, "Kontrola náhledu");
  await page.getByLabel("Selektor cíle").fill("#sum");
  await page.getByLabel("Očekávaný text nebo hodnota").fill("10");
  await page.getByLabel("Před kontrolou klikni na (volitelné)").fill("#add");
  await click(page, "Spustit kontrolu náhledu");
  await expect(
    page.getByText("Kontrola prošla.", { exact: true }),
  ).toBeVisible();
  await expect(frame.locator("#sum")).toHaveText("10");
  expect(
    await frame
      .locator("#sum")
      .evaluate(() => localStorage.getItem("test-parent-marker")),
  ).toBeNull();
  expect(
    await page.evaluate(() => localStorage.getItem("test-total")),
  ).toBeNull();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some(
          (key) =>
            key.startsWith("vibedesk:preview:v1:") &&
            localStorage.getItem(key)?.includes("test-total"),
        ),
      ),
    )
    .toBe(true);
  await click(page, "Restart");
  await expect(frame.locator("#sum")).toHaveText("10");
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await click(page, "Náhled");
  await expect(frame.locator("#sum")).toHaveText("10");
  await expect(page.locator('iframe[title="Živý náhled"]')).toHaveAttribute(
    "sandbox",
    "allow-scripts",
  );
  const clear = page.getByText("Vymazat data náhledu", { exact: true });
  await clear.click();
  const approval = page.getByRole("dialog", { name: "Vymazat data náhledu" });
  await expect(approval).toBeVisible();
  await expect(
    approval.getByRole("button", { name: "Vymazat", exact: true }),
  ).toHaveCSS("background-color", "rgb(89, 61, 212)");
  await page.keyboard.press("Escape");
  await expect(clear).toBeFocused();
  await expect(frame.locator("#sum")).toHaveText("10");
  await click(page, "Vymazat data náhledu");
  await page
    .getByRole("dialog", { name: "Vymazat data náhledu" })
    .getByRole("button", { name: "Vymazat", exact: true })
    .click();
  await expect(frame.locator("#sum")).toHaveText("0");
});

test("invalid inline JavaScript keeps the last working preview and names the source", async ({
  page,
}) => {
  await setup(
    page,
    "<h1>Funkční aplikace</h1><button onclick=\"this.textContent='Hotovo'\">Vyzkoušet</button>",
  );
  await click(page, "Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await expect(page.locator('iframe[title="Živý náhled"]')).toHaveAttribute("aria-busy", "false");
  await frame.getByRole("button", { name: "Vyzkoušet" }).click();
  await expect(frame.getByRole("button", { name: "Hotovo" })).toBeVisible();
  await click(page, "Kód");
  const code = page.locator(".cm-content");
  await code.press("Control+End");
  await page.keyboard.insertText("\n<script>const broken = ;</script>");
  await click(page, "Náhled");
  await expect(
    page.getByText("Chyba syntaxe. Zobrazuje se předchozí náhled.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    frame.getByRole("heading", { name: "Funkční aplikace" }),
  ).toBeVisible();
  await page.getByText(/Problémy \([1-9]/).click();
  await expect(page.locator(".issues")).toContainText("index.html");
  await page.getByTitle("Zpět", { exact: true }).click();
  await expect(page.getByText("Problémy (0)", { exact: true })).toBeVisible();
  await expect(page.locator('iframe[title="Živý náhled"]')).toHaveAttribute("aria-busy", "false");
  await frame.getByRole("button", { name: "Vyzkoušet" }).click();
  await expect(frame.getByRole("button", { name: "Hotovo" })).toBeVisible();
});
