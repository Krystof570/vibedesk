import { test, expect } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { readFile } from "node:fs/promises";

test("failed persistence protects the latest draft until a successful retry", async ({
  page,
}) => {
  await page.goto("/");
  const draft = page.locator(".box textarea");
  await draft.fill("První zápis");
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("quota", "QuotaExceededError");
    };
  });
  const guarded = () =>
    page.evaluate(
      () =>
        !window.dispatchEvent(new Event("beforeunload", { cancelable: true })),
    );
  await draft.fill("Zachovej rozepsanou práci");
  await expect(page.locator("strong[role=alert]")).toContainText(
    "Zápis selhal",
  );
  expect(await guarded()).toBe(true);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Stáhnout zálohu" }).click();
  expect(await readFile(await (await downloading).path(), "utf8")).toContain(
    "Zachovej rozepsanou práci",
  );
  await page.getByRole("button", { name: "Zkusit uložit znovu" }).click();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  expect(await guarded()).toBe(false);
  await page.reload();
  await expect(draft).toHaveValue("Zachovej rozepsanou práci");
});

test("a partially imported archive reports excluded entries without exposing their contents", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "Klienti.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({
        "index.html": strToU8("<h1>Klienti</h1>"),
        ".env": strToU8("ignored-fixture"),
        "data.txt": strToU8("p".repeat(200000)),
        "test.bin": new Uint8Array([0, 1, 2]),
      }),
    ),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/ZIP.*vynecháno.*3/i)).toBeVisible();
  await expect(page.locator("body")).not.toContainText("ignored-fixture");
});

test("restored backups immediately pause interrupted jobs and clear missing panels", async ({
  page,
}) => {
  await page.goto("/");
  const settings = () => page.getByText("Nastavení", { exact: true }).click();
  async function snapshot() {
    const downloading = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Stáhnout zálohu", exact: true })
      .click();
    return JSON.parse(await readFile(await (await downloading).path(), "utf8"));
  }
  await settings();
  const data = await snapshot();
  const project = data.projects[0];
  project.panel = "missing";
  project.studio.tasks.push({
    id: "interrupted",
    name: "Návrh",
    description: "Uprav text",
    priority: 1,
    depends: "",
    status: "Probíhá",
    steps: [],
    step: 0,
    history: [],
    model: "",
    chat: project.active,
    checkpoint: "",
    context: [],
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "Obnova.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await page
    .getByRole("dialog", { name: "Obnovit zálohu" })
    .getByRole("button", { name: "Obnovit", exact: true })
    .click();
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await settings();
  const restored = (await snapshot()).projects[0];
  expect(restored.panel).toBe("");
  expect(restored.studio.tasks[0].status).toBe("Pozastaveno");
});
test("comparing screenshots respects local-only routing even with a cloud account", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "status")
      return route.fulfill({
        json: {
          auth: true,
          ai: true,
          providers: ["OpenRouter", "Ollama"].map((name) => ({
            name,
            enabled: true,
          })),
        },
      });
    calls.push(body.provider);
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await page.getByTitle("Free only").click();
  await page.getByLabel("Směrování").selectOption("Local");
  await page.keyboard.press("Escape");
  const buffer = await page.screenshot();
  await page.getByTitle("Kontext", { exact: true }).click();
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Porovnat dva screenshoty" }).click();
  await (
    await choosing
  ).setFiles(
    ["a.png", "b.png"].map((name) => ({ name, mimeType: "image/png", buffer })),
  );
  await expect(page.getByTitle("Odebrat obrázek")).toBeVisible();
  calls.length = 0;
  await page.locator(".box textarea").fill("Porovnej kontrast snímků");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(
    page.getByText(/Kompatibilní bezplatný model/).first(),
  ).toBeVisible();
  expect(calls).toEqual(["Ollama"]);
});
