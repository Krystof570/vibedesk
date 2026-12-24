import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const click = (p: Page, name: string) =>
  p.getByText(name, { exact: true }).filter({ visible: true }).first().click();
async function open(p: Page) {
  await click(p, "Nastavení");
  await click(p, "Správa AI");
  await click(p, "Práce s externí AI");
}
const doc = JSON.stringify({
  type: "create",
  name: "Návrh ze schránky",
  value: "Jedinečný obsah",
  id: "new",
  rev: 0,
});
test("local personalization exports metadata, never the existing chat", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".box textarea").fill("Nesdílet tento soukromý text");
  await click(page, "Nastavení");
  await click(page, "Přizpůsobení pomocí AI");
  await page.context().setOffline(true);
  await page.getByLabel("Co chcete ve VibeDesku změnit?").fill("Zvětšit písmo");
  await click(page, "Vygenerovat zadání pro AI");
  const editor = page.getByLabel("Kompletní prompt k úpravě");
  const prompt = await editor.inputValue();
  expect(prompt).toContain("VibeDesk " + version);
  expect(prompt).toMatch(/Commit sestavení ([a-f0-9]{7,40}|nezjištěn)\n/);
  expect(prompt).toContain("Zvětšit písmo");
  expect(prompt).not.toContain("Nesdílet");
  if (process.env.AUDIT_SHOTS)
    await page.screenshot({
      path: process.env.AUDIT_SHOTS + "/prizpusobeni.png",
    });
  await editor.fill(prompt + "\nRuční změna");
  for (const ext of ["md", "txt"]) {
    const received = page.waitForEvent("download");
    await click(page, "Uložit ." + ext);
    expect(await readFile(await (await received).path(), "utf8")).toEqual(
      prompt + "\nRuční změna",
    );
  }
  await editor.fill("password=" + "x".repeat(12));
  await expect(page.getByText("Uložit .md")).toBeDisabled();
});
test("review manual proposals before rejection or acceptance", async ({
  page,
}) => {
  await page.goto("/");
  for (const action of ["Odmítnout", "Přijmout"]) {
    await open(page);
    await page.getByLabel("Zadání", { exact: true }).fill("Zpracuj zápis");
    await page.getByLabel("Odpověď AI ve formátu JSON").fill(doc);
    if (process.env.AUDIT_SHOTS)
      await page.screenshot({ path: process.env.AUDIT_SHOTS + "/predani.png" });
    await click(page, "Zobrazit rozdíly");
    await expect(page.getByRole("dialog")).toContainText("Jedinečný obsah");
    await click(page, action);
    if (action === "Odmítnout")
      await expect(
        page.getByText("Návrh ze schránky", { exact: true }),
      ).toHaveCount(0);
  }
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await expect(
    page.getByText("Návrh ze schránky", { exact: true }).first(),
  ).toBeVisible();
});
test("simulated desktop bridge requires login and selected input", async ({
  page,
}) => {
  await page.addInitScript((doc) => {
    Object.assign(window, {
      vibeDeskDesktop: {
        codexStatus: async () => ({ installed: true, chatgpt: true }),
        progress: () => () => {},
        askCodex: async (input: string) =>
          input.includes("Zpracuj zápis") ? doc : "",
      },
    });
  }, doc);
  await page.goto("/");
  await open(page);
  await page.getByLabel("Zadání", { exact: true }).fill("Zpracuj zápis");
  await expect(page.getByText("Předat do Codexu")).toBeDisabled();
  await click(page, "Ověřit Codex a přihlášení");
  await click(page, "Předat do Codexu");
  await expect(page.getByLabel("Odpověď AI ve formátu JSON")).toHaveValue(doc);
  await click(page, "Zobrazit rozdíly");
  await click(page, "Odmítnout");
});
test("development generation sends only explicitly approved prototype requests", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models")
      return route.fulfill({
        json: ["nemotron-test", "nemotron-next"].map((name) => ({
          name,
          id: "nvidia/" + name,
          context_length: 0,
          free: false,
        })),
      });
    if (body.action === "chat") {
      expect(body.confirmedPrototype).toBe(true);
      expect(body.paid).toBe(false);
      expect(body.access).toBe("development");
      calls.push(body.model);
      if (calls.length === 1)
        return route.fulfill({ status: 503, json: { error: "offline" } });
      return route.fulfill({
        contentType: "text/event-stream",
        body:
          "data: " +
          JSON.stringify({
            choices: [{ delta: { content: doc }, finish_reason: "stop" }],
          }) +
          "\n\ndata: [DONE]\n\n",
      });
    }
    return route.fulfill({
      json: {
        auth: true,
        ai: true,
        personalKeys: true,
        providers: [
          {
            name: "NVIDIA",
            enabled: true,
            source: "session",
            generationBlocked: true,
          },
        ],
      },
    });
  });
  await page.goto("/");
  await open(page);
  await page.getByLabel("Zadání", { exact: true }).fill("Zpracuj zápis");
  await click(page, "NVIDIA Build · vývoj prototypů");
  await click(page, "Načíst vývojové modely");
  await page.getByLabel(/Při výpadku zkusit/).check();
  await expect(page.getByText("Odeslat prototyp do NVIDIA")).toBeDisabled();
  await page.getByLabel(/Ověřil jsem vývojový/).check();
  await page.getByLabel("Zadání", { exact: true }).fill("Změněné zadání");
  await expect(page.getByText("Odeslat prototyp do NVIDIA")).toBeDisabled();
  await page.getByLabel(/Ověřil jsem vývojový/).check();
  await click(page, "Odeslat prototyp do NVIDIA");
  await expect(page.getByLabel("Odpověď AI ve formátu JSON")).toHaveValue(doc);
  expect(calls).toEqual(["nvidia/nemotron-test", "nvidia/nemotron-next"]);
  await expect(page.getByText("Odeslat prototyp do NVIDIA")).toBeDisabled();
});

test("desktop first run distinguishes login from a simulated live test", async ({
  page,
}) => {
  await page.route("**/api", (route) =>
    route.fulfill({
      json: {
        auth: true,
        ai: false,
        desktop: true,
        personalKeys: true,
        providers: [],
      },
    }),
  );
  await page.addInitScript(() => {
    Object.assign(window, {
      vibeDeskDesktop: {
        codexStatus: async () => ({ installed: true, chatgpt: true }),
        progress: () => () => {},
        testCodex: async (...data: unknown[]) => {
          if (data.length) throw Error("Test dostal data projektu");
          return "JAVOR";
        },
      },
    });
  });
  await page.goto("/");
  await click(page, "Mám ChatGPT Plus");
  await expect(
    page.getByText("Odeslat živý test", { exact: true }),
  ).toHaveCount(0);
  await click(page, "Ověřit instalaci a přihlášení");
  await expect(
    page.getByText(/Přihlášení přes ChatGPT je ověřené/),
  ).toBeVisible();
  await click(page, "Odeslat živý test");
  await expect(
    page.getByRole("status").filter({ hasText: "JAVOR" }),
  ).toBeVisible();
  if (process.env.AUDIT_SHOTS)
    await page.screenshot({ path: process.env.AUDIT_SHOTS + "/plus-test.png" });
  await click(page, "Začít pracovat");
  await expect(
    page.getByRole("dialog", { name: "Práce s externí AI" }),
  ).toBeVisible();
});

test("proposal review detects a broken destination inside the isolated preview", async ({
  page,
}) => {
  await page.goto("/");
  await open(page);
  await page.getByLabel("Zadání", { exact: true }).fill("Vytvoř navigaci");
  await page.getByLabel("Odpověď AI ve formátu JSON").fill(
    JSON.stringify({
      type: "files",
      id: "new",
      rev: 0,
      name: "Návrh",
      files: { "index.html": '<h1>Test</h1><a href="#missing">Kontakt</a>' },
    }),
  );
  await click(page, "Zobrazit rozdíly");
  await expect(
    page.getByText(/Selhalo · Návaznost odkazů.*Chybí kotva #missing/),
  ).toBeVisible();
  await click(page, "Odmítnout");
});
