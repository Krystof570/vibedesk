import { test, expect } from "./workspace-test";
import type { Page } from "@playwright/test";
const saved = async (p: Page) =>
  expect(p.locator("footer")).toContainText("Uloženo lokálně");
const shot = async (p: Page, key: string) => {
  if (process.env.SHOTS) {
    await p.waitForTimeout(300);
    await p.screenshot({ path: process.env.SHOTS + "/" + key + ".png" });
  }
};
test("recover a cut file after reload without duplicating complete files", async ({
  page: p,
}) => {
  let turn = 0;
  const prefix =
    '@@APP {"id":"new","rev":0}\n@@FILE index.html\n<button id="ok">Klik</button><script src="a.js"></script>\n@@END\n';
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action !== "chat")
      return route.fulfill({ json: { auth: true, ai: true } });
    turn++;
    if (turn === 2) {
      expect(b.messages.at(-1).content).toContain("dokončené soubory");
      expect(b.messages.at(-1).content).toContain("index.html");
      expect(b.messages.at(-1).content).not.toContain("<button");
    }
    const content =
      turn === 1
        ? prefix + "@@FILE a.js\ndocum"
        : '@@FILE a.js\ndocument.querySelector("button").onclick=e=>e.target.textContent="OK"\n@@END\n@@DONE';
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [
            {
              delta: { content },
              finish_reason: turn === 1 ? "length" : "stop",
            },
          ],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  await p.goto("/");
  await p.locator(".box textarea").fill("App");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await expect(p.locator(".result")).toContainText("limit tokenů");
  await saved(p);
  await p.reload();
  await expect(p.locator(".result pre")).toContainText("docum");
  await expect(p.getByText("Zkontrolovat změnu")).toHaveCount(0);
  await p.getByText("Pokračovat v generování").click();
  await p.getByText("Zkontrolovat změnu").click();
  await p.getByText("Přijmout", { exact: true }).click();
  await p.getByText("Náhled", { exact: true }).click();
  const button = p.frameLocator("iframe").locator("button");
  await button.click();
  await expect(button).toHaveText("OK");
  expect(turn).toBe(2);
  await p.evaluate(() => localStorage.setItem("desk-test", "private"));
  expect(
    await button.evaluate(() => {
      let denied = 0;
      try {
        void parent.document.body;
      } catch {
        denied++;
      }
      try {
        void document.cookie;
      } catch {
        denied++;
      }
      return [denied, localStorage.getItem("desk-test")];
    }),
  ).toEqual([2, null]);
});
test("stale tab cannot overwrite saved work", async ({ page: p, context }) => {
  await p.goto("/");
  await p.locator(".box textarea").fill("A");
  await saved(p);
  const q = await context.newPage();
  await q.goto("/");
  await expect(q.locator(".box textarea")).toHaveValue("A");
  await p.locator(".box textarea").fill("B");
  await saved(p);
  await q.locator(".box textarea").fill("C");
  await expect(q.locator("strong[role=alert]")).toContainText("jiná karta");
  await p.reload();
  await expect(p.locator(".box textarea")).toHaveValue("B");
});
test("desktop, tablet and phone, both themes", async ({ page: p }) => {
  test.setTimeout(65000);
  await p.goto("/");
  await p.locator("h1").waitFor();
  for (const [width, height] of [
    [1920, 1080],
    [2560, 1440],
    [1366, 768],
    [1024, 768],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    for (const theme of ["svetly", "tmavy"]) {
      const heading = await p.locator("h1").boundingBox();
      expect(heading?.width ?? 0).toBeGreaterThan(180);
      expect(heading?.height ?? Infinity).toBeLessThan(112);
      await shot(p, theme + width);
      expect(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      ).toBe(true);
      await p.getByTitle("Změnit motiv").click();
    }
  }
  await p.setViewportSize({ width: 1366, height: 768 });
  await saved(p);
  await p.reload();
  await p.getByText("Nastavení", { exact: true }).click();
  await shot(p, "nastaveni");
  await p.keyboard.press("Escape");
  await p.getByText("Nástroje Pro", { exact: true }).click();
  await p.getByText("GitHub", { exact: true }).click();
  await shot(p, "github");
});
test("family budget, formula, XLSX, changing live chart", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.getByText("Tabulka", { exact: true }).click();
  const cell = (k: string) => p.getByLabel(k, { exact: true });
  for (const [k, v] of Object.entries({
    A1: "Položka",
    B1: "Kč",
    A2: "Příjem",
    B2: "40000",
    A3: "Bydlení",
    B3: "18000",
    A4: "Jídlo",
    B4: "8000",
    A5: "Zbývá",
    B5: "=B2-B3-B4",
  }))
    await cell(k).fill(v);
  const select = async () => {
    await cell("A1").click();
    await cell("B5").click({ modifiers: ["Shift"] });
  };
  await select();
  await expect(cell("B5")).toHaveValue("14000");
  await shot(p, "tabulka");
  await p.getByText("Vytvořit graf").click();
  const image = () =>
    p.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await p.waitForTimeout(1200);
  const first = await image();
  await p.locator(".tabs").getByText("Nová tabulka", { exact: true }).click();
  await cell("B3").fill("23000");
  await cell("A1").click();
  await expect(cell("B5")).toHaveValue("9000");
  const dl = p.waitForEvent("download");
  await p.getByText("XLSX", { exact: true }).click();
  expect((await dl).suggestedFilename()).toMatch(/xlsx$/);
  await saved(p);
  await p.reload();
  await expect(cell("B5")).toHaveValue("9000");
  await p.getByText("Grafy", { exact: true }).click();
  await p.getByRole("dialog").getByText("Nový graf", { exact: true }).click();
  await p.waitForTimeout(1200);
  expect(await image()).not.toBe(first);
  await shot(p, "graf");
});
test("GitHub panel reads mock repo, branch, commits and blob", async ({
  page: p,
}) => {
  const sha = "a".repeat(40);
  const responses: Record<string, unknown> = {
    status: { auth: true, git: true },
    repos: ["demo/finance"],
    branches: [{ name: "main", commit: { sha } }],
    commits: [{ commit: { message: "Přidán graf výdajů" } }],
    tree: {
      tree: ["index.html", "styles.css", "script.js"].map((path) => ({
        path,
        size: 1800,
        type: "blob",
        sha,
      })),
    },
    blob: { text: "<h1>Rodinný rozpočet</h1>" },
  };
  await p.route("**/api", (route) =>
    route.fulfill({ json: responses[route.request().postDataJSON().action] }),
  );
  await p.goto("/");
  const click = (s: string) => p.getByText(s, { exact: true }).click();
  await click("Nástroje Pro");
  await click("GitHub");
  await click("Načíst repozitáře");
  await p.getByPlaceholder("vlastník/repozitář").fill("demo/finance");
  await click("Načíst větve");
  await p.locator("fieldset select").first().selectOption("main");
  await click("commits");
  await expect(p.getByText("Přidán graf výdajů")).toBeVisible();
  await click("index.html");
  await expect(p.getByText("✓ index.html")).toBeVisible();
  await shot(p, "github-simulace");
});
test("old IndexedDB row without revision survives upgrade and quota error", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator(".box textarea").fill("Původní");
  await saved(p);
  await p.evaluate(
    async () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open("VibeDesk");
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("desk", "readwrite"),
            table = tx.objectStore("desk"),
            get = table.get(1);
          get.onsuccess = () => {
            table.put({ id: 1, data: get.result.data });
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await p.reload();
  await expect(p.locator(".box textarea")).toHaveValue("Původní");
  await p.locator(".box textarea").fill("Upraveno");
  await saved(p);
  await p.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("quota", "QuotaExceededError");
    };
  });
  await p.locator(".box textarea").fill("Neuloženo");
  await expect(p.locator("strong[role=alert]")).toContainText("Zápis selhal");
  p.once("dialog", async (dialog) => {
    expect(dialog.type()).toBe("beforeunload");
    await dialog.accept();
  });
  await p.reload();
  await expect(p.locator(".box textarea")).toHaveValue("Upraveno");
});
test("offline and manual cancellation preserve draft", async ({ page: p }) => {
  let calls = 0;
  await p.route("**/api", async (route) => {
    if (route.request().postDataJSON().action !== "chat")
      return route.fulfill({ json: { auth: true, ai: true } });
    if (++calls === 1) return route.abort("internetdisconnected");
    await new Promise((r) => setTimeout(r, 1500));
    await route.abort();
  });
  await p.goto("/");
  await p.locator(".box textarea").fill("Návrh");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await expect(p.locator(".result")).toContainText("síťové");
  await p.getByText("Zkusit znovu").click();
  await expect.poll(() => calls).toBe(2);
  await p.getByTitle("Zastavit").click();
  await expect(p.locator(".result").last()).toContainText(
    "zastaveno uživatelem",
  );
  await expect(p.locator(".result").first()).toContainText("síťové");
});

test("failed autosave can be retried without losing the latest draft", async ({
  page: p,
}) => {
  await p.goto("/");
  const draft = p.locator(".box textarea");
  await draft.fill("Původní stav.");
  await saved(p);
  await p.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      IDBObjectStore.prototype.put = put;
      void args;
      throw new DOMException("quota", "QuotaExceededError");
    };
  });
  await draft.fill("Nový rozpracovaný stav.");
  await expect(
    p.getByText("Zkusit uložit znovu", { exact: true }),
  ).toBeVisible();
  await p.getByText("Zkusit uložit znovu", { exact: true }).click();
  await saved(p);
  await p.reload();
  await expect(draft).toHaveValue("Nový rozpracovaný stav.");
});

test("repeated import errors share one non-blocking notice", async ({
  page: p,
}) => {
  let popups = 0;
  p.on("dialog", async (dialog) => {
    popups++;
    await dialog.dismiss();
  });
  await p.goto("/");
  await p.locator("h1").waitFor();
  for (let attempt = 0; attempt < 2; attempt++) {
    await p
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: "nepodporovany.xyz",
        mimeType: "text/plain",
        buffer: Buffer.from("Test"),
      });
    await expect(
      p.getByText("Nepodporovaný typ", { exact: true }),
    ).toBeVisible();
  }
  expect(popups).toBe(0);
  await expect(p.getByText("Nepodporovaný typ", { exact: true })).toHaveCount(
    1,
  );
  await p.getByRole("button", { name: "Zavřít oznámení" }).click();
  await expect(p.getByText("Nepodporovaný typ", { exact: true })).toHaveCount(
    0,
  );
});

test("SSE cooldown survives reload without losing the partial answer or sending a paid request", async ({
  page,
}) => {
  const start = new Date();
  await page.clock.setFixedTime(start);
  let requests = 0;
  await page.route("**/api", (route) => {
    const { action, paid, messages } = route.request().postDataJSON();
    if (action !== "chat")
      return route.fulfill({ json: { auth: true, ai: true } });
    requests++;
    expect(paid).toBe(false);
    expect(messages.at(-1).content).toContain("Připrav projekt");
    if (requests === 2)
      return route.fulfill({
        status: 503,
        json: { error: "Model je stále nedostupný." },
      });
    const events =
      requests === 1
        ? [
            { choices: [{ delta: { content: "Rozpracovaný soubor." } }] },
            {
              error: {
                status: 429,
                message: "Model dočasně omezený (429).",
                retryAfter: "30",
              },
            },
          ]
        : [
            {
              choices: [
                {
                  delta: { content: "Pokračování hotovo." },
                  finish_reason: "stop",
                },
              ],
            },
          ];
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        events
          .map((event) => "data: " + JSON.stringify(event) + "\n\n")
          .join("") + (requests === 1 ? "" : "data: [DONE]\n\n"),
    });
  });
  await page.goto("/");
  await page.locator(".box textarea").fill("Připrav projekt");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(page.getByText(/Model dočasně omezený/)).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.locator(".result pre")).toContainText(
    "Rozpracovaný soubor.",
  );
  await page.getByText("Pokračovat v generování", { exact: true }).click();
  await expect(page.getByText(/Zkus pokračovat za 30 s/)).toBeVisible();
  expect(requests).toBe(1);
  await page.clock.setFixedTime(new Date(start.getTime() + 31000));
  await page.getByText("Zkusit znovu", { exact: true }).click();
  await expect(page.getByText(/Model je stále nedostupný/)).toBeVisible();
  await expect(page.locator(".result pre").last()).toContainText(
    "Rozpracovaný soubor.",
  );
  await page.getByText("Pokračovat v generování", { exact: true }).click();
  await expect(page.getByText(/Zkus pokračovat za 45 s/)).toBeVisible();
  expect(requests).toBe(2);
  await page.clock.setFixedTime(new Date(start.getTime() + 77000));
  await page.getByText("Pokračovat v generování", { exact: true }).click();
  await expect(
    page.getByText("Pokračování hotovo.", { exact: true }),
  ).toBeVisible();
  expect(requests).toBe(3);
});
