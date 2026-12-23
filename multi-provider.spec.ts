import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const names = ["OpenRouter", "Groq", "Gemini"];
const service = (name: string, enabled: boolean) => ({
  name, enabled, env: name.toUpperCase(), ...(enabled ? { source: "session" } : {}),
});
const model = (name: string) => ({
  id: name + "-mock-free", name: name + " test", context_length: 64000,
  max: 8192, free: true, pricing: { prompt: 0, completion: 0 }, params: ["max_tokens"],
});
const event = (value: object) => "data: " + JSON.stringify(value) + "\n\n";
const answer = (content: string) => event({
  choices: [{ delta: { content }, finish_reason: "stop" }],
}) + "data: [DONE]\n\n";

async function automatic(page: Page) {
  await page.getByTitle("Free only").click();
  await page.getByLabel("Směrování").selectOption("Auto");
  await page.keyboard.press("Escape");
}

async function submit(page: Page, text: string) {
  await page.getByLabel("Pracovní režim").selectOption("ASK");
  await page.locator(".box textarea").fill(text);
  await page.getByTitle("Odeslat", { exact: true }).click();
}

test("mobile onboarding can connect and remove a personal key without exporting it", async ({ page }) => {
  const credential = "mock-onboarding-key-that-must-not-be-exported";
  let connected = false;
  let attempts = 0;
  await page.setViewportSize({ width: 360, height: 760 });
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "providerConnect") {
      attempts++;
      if (body.key !== credential) return route.fulfill({ status: 401, json: { error: "Poskytovatel odmítl API klíč." } });
      connected = true;
      return route.fulfill({ json: { models: 1, free: 1 } });
    }
    if (body.action === "providerDisconnect") {
      connected = false;
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ json: {
      auth: true, ai: connected, enabled: true, personalKeys: true,
      providers: names.map((name) => service(name, name === "OpenRouter" && connected)),
    } });
  });
  await page.goto("/");
  const wizard = page.getByRole("dialog", { name: "Průvodce AI" });
  await expect(wizard.getByRole("heading", { name: "Vítej ve VibeDesku" })).toBeVisible();
  await wizard.getByRole("button", { name: "Pokračovat" }).click();
  const key = wizard.getByLabel("API klíč OpenRouter");
  const save = wizard.getByRole("button", { name: "Ověřit a uložit OpenRouter" });
  await key.fill("mock-invalid-key");
  await save.click();
  await expect(wizard.getByText(/odmítl API klíč/)).toBeVisible();
  await key.fill(credential);
  await save.click();
  await expect(wizard.getByText(/Připojení ověřeno/)).toBeVisible();
  await expect(key).toHaveValue("");
  expect(await wizard.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(360);
  await wizard.getByRole("button", { name: "Pokračovat" }).click();
  await expect(wizard.getByRole("checkbox")).toBeChecked();
  await wizard.getByRole("button", { name: "Pokračovat" }).click();
  await expect(wizard.getByText(/Připojené služby · OpenRouter/)).toBeVisible();
  await wizard.getByRole("button", { name: "Začít pracovat" }).click();
  await expect(wizard).toBeHidden();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");

  await page.setViewportSize({ width: 1100, height: 780 });
  await page.getByText("Nastavení", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Stáhnout zálohu", exact: true }).click();
  expect(await readFile(await (await download).path(), "utf8")).not.toContain(credential);
  await page.getByRole("button", { name: "Průvodce připojením AI" }).click();
  await wizard.getByRole("button", { name: "Pokračovat" }).click();
  await wizard.getByRole("button", { name: "Odstranit klíč" }).click();
  await expect(wizard.getByText("Vlastní klíč byl odstraněn.")).toBeVisible();
  expect(attempts).toBe(2);
  expect(connected).toBe(false);
});

test("automatic chat recovers from two provider failures without mixing drafts or repeating the user message", async ({ page }) => {
  const calls: { provider: string; messages: object[] }[] = [];
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model(body.provider)] });
    if (body.action !== "chat") return route.fulfill({ json: { auth: true, ai: true, providers: names.map((name) => service(name, true)) } });
    expect(body.paid).toBe(false);
    calls.push(body);
    if (body.provider === "OpenRouter") return route.fulfill({
      status: 429, headers: { "Retry-After": "120" }, json: { error: "Fiktivní denní limit" },
    });
    if (body.provider === "Groq") return route.fulfill({
      contentType: "text/event-stream",
      body: event({ choices: [{ delta: { content: "Tento neúplný text se nemá objevit." } }] }) +
        event({ error: { status: 429, message: "Fiktivní limit Groq", retryAfter: "80" } }),
    });
    return route.fulfill({ contentType: "text/event-stream", body: answer("Odpověď po přepnutí") });
  });
  await page.goto("/");
  await automatic(page);
  await submit(page, "Zdravím ze zkušebního projektu.");
  const consent = page.getByRole("dialog", { name: "Odeslat zadání k AI" });
  await expect(consent).toContainText("Gemini");
  expect(calls).toHaveLength(0);
  await consent.getByRole("button", { name: "Odeslat k AI" }).click();
  await expect(page.getByText("Odpověď po přepnutí", { exact: true })).toBeVisible();
  await expect(page.getByText("Tento neúplný text se nemá objevit.", { exact: true })).toHaveCount(0);
  await expect(page.locator(".feed").getByText("Zdravím ze zkušebního projektu.", { exact: true })).toHaveCount(1);
  expect(calls.map((entry) => entry.provider)).toEqual(names);
  expect(calls.map((entry) => entry.messages)).toEqual([calls[0].messages, calls[0].messages, calls[0].messages]);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await expect(page.getByText("Odpověď po přepnutí", { exact: true })).toBeVisible();
  await expect(page.getByText(/automatické přepnutí/)).toBeVisible();
});

test("automatic chat stops after the eligible providers fail and keeps the prompt for recovery", async ({ page }) => {
  let calls = 0;
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model(body.provider)] });
    if (body.action !== "chat") return route.fulfill({ json: { auth: true, ai: true, providers: names.map((name) => service(name, true)) } });
    calls++;
    return route.fulfill({ status: 503, json: { error: "Dočasný testovací výpadek" } });
  });
  await page.goto("/");
  await automatic(page);
  await submit(page, "Zachovej rozepsané zadání.");
  await page.getByRole("button", { name: "Odeslat k AI", exact: true }).click();
  await expect(page.getByText(/Dočasný testovací výpadek/).first()).toBeVisible();
  await expect(page.locator(".box textarea")).toHaveValue("Zachovej rozepsané zadání.");
  expect(calls).toBe(3);
});

test("Deep Work switches providers after quota exhaustion and verifies a responsive multi-page draft", async ({ page }) => {
  const calls: { provider: string; stage: string; messages: object[] }[] = [];
  const sources = {
    "index.html": '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><h1>Úvod</h1><a href="detail.html">Otevřít detail</a>',
    "detail.html": '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><h1 id="detail">Detail</h1><button id="ready">Potvrdit</button><output id="result"></output><script>document.getElementById("ready").onclick=()=>document.getElementById("result").textContent="Hotovo"</script>',
  };
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model(body.provider)] });
    if (body.action !== "chat") return route.fulfill({ json: {
      auth: true, ai: true, providers: ["OpenRouter", "Gemini"].map((name) => service(name, true)),
    } });
    calls.push(body);
    expect(body.paid).toBe(false);
    expect(body.outputLimit).toBeGreaterThanOrEqual(256);
    if (body.stage === "architecture") return route.fulfill({
      contentType: "text/event-stream",
      body: answer(JSON.stringify({
        name: "Dvě stránky", summary: "Malý responzivní projekt.",
        files: [
          { path: "index.html", purpose: "Úvod s odkazem", needs: [] },
          { path: "detail.html", purpose: "Interakce", needs: [] },
        ],
        checks: [{ page: "detail.html", width: 375, name: "Akce funguje na mobilu",
          selector: "#result", click: "#ready", expected: "Hotovo",
          fill: "", value: "", visible: false, restart: false }],
      })),
    });
    if (body.provider === "OpenRouter") return route.fulfill({
      status: 429, headers: { "Retry-After": "100" }, json: { error: "Vyčerpaná testovací kvóta" },
    });
    const text = '@@APP {"id":"new","rev":0}\n' +
      Object.entries(sources).map(([path, value]) => "@@FILE " + path + "\n" + value + "\n@@END\n").join("") +
      "@@DONE";
    return route.fulfill({ contentType: "text/event-stream", body: answer(text) });
  });
  await page.goto("/");
  await automatic(page);
  await page.getByLabel("Režim inteligence").selectOption("Deep Work");
  await page.locator(".box textarea").fill("Vytvoř komplexní responzivní aplikaci fiktivního projektu s úvodem a detailní stránkou.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  const consent = page.getByRole("dialog", { name: "Spustit automatické kroky" });
  await expect(consent).toContainText("Gemini");
  await consent.getByRole("button", { name: "Spustit", exact: true }).click();
  await page.getByText("Zkontrolovat změnu", { exact: true }).click();
  const review = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(review).toContainText("Prošlo · Akce funguje na mobilu");
  await review.getByRole("button", { name: "Přijmout", exact: true }).click();
  await page.getByText("Náhled", { exact: true }).click();
  const preview = page.frameLocator('iframe[title="Živý náhled"]');
  await preview.getByRole("link", { name: "Otevřít detail" }).click();
  await preview.getByRole("button", { name: "Potvrdit" }).click();
  await expect(preview.locator("#result")).toHaveText("Hotovo");
  expect(calls.map(({ provider, stage }) => provider + "/" + stage)).toEqual([
    "OpenRouter/architecture", "OpenRouter/files", "Gemini/files",
  ]);
  expect(calls[1].messages).toEqual(calls[2].messages);
});
