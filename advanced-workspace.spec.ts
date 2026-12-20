import { test, expect } from "./workspace-test";

const stream = (content: string) => ({
  contentType: "text/event-stream",
  body:
    "data: " +
    JSON.stringify({
      choices: [{ delta: { content }, finish_reason: "stop" }],
      usage: { prompt_tokens: 200, completion_tokens: 100, cost: 0 },
    }) +
    "\n\ndata: [DONE]\n\n",
});

test("Deep Work uses the existing approved queue and makes only the two needed requests", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models")
      return route.fulfill({
        json: [
          {
            id: "fixture:free",
            name: "Testovací model",
            free: true,
            context_length: 32000,
            max: 4096,
            params: ["max_tokens"],
            pricing: { prompt: "0", completion: "0" },
          },
        ],
      });
    if (body.action !== "chat")
      return route.fulfill({
        json: { auth: true, ai: true, paidEnabled: false },
      });
    expect(body).toMatchObject({
      profile: "Deep Work",
      paid: false,
      model: "fixture:free",
    });
    expect(body.outputLimit).toBeGreaterThan(255);
    calls.push(body.stage);
    return route.fulfill(
      stream(
        body.stage === "architecture"
          ? JSON.stringify({
              name: "Fiktivní studio",
              summary: "Jednoduchý test plánování s jedním krokem.",
              files: [
                { path: "styles.css", purpose: "Barvy a styl", needs: [] },
                {
                  path: "index.html",
                  purpose: "Úvodní stránka",
                  needs: ["styles.css"],
                },
              ],
            })
          : '@@APP {"id":"new","rev":0}\n@@FILE styles.css\nbody{color:navy}\n@@END\n@@FILE index.html\n<link rel="stylesheet" href="styles.css"><h1>Fiktivní studio</h1>\n@@END\n@@DONE',
      ),
    );
  });
  await page.goto("/");
  await page.getByLabel("Režim inteligence").selectOption("Deep Work");
  await page
    .locator(".box textarea")
    .fill("Vytvoř vícestránkový web pro fiktivní studio.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await page.getByText("Zkontrolovat změnu", { exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Návrh změny" })).toContainText(
    "index.html",
  );
  await expect(page.getByRole("dialog", { name: "Návrh změny" })).toContainText(
    "Prošlo · Spuštění bez výjimky",
  );
  await page.getByText("Přijmout", { exact: true }).click();
  await page.getByText("Náhled", { exact: true }).click();
  await expect(
    page.frameLocator('iframe[title="Živý náhled"]').getByRole("heading"),
  ).toHaveText("Fiktivní studio");
  expect(calls).toEqual(["architecture", "files"]);
  await page.reload();
  await expect(page.getByLabel("Režim inteligence")).toHaveValue("Deep Work");
});

test("thirty turns recover an exact standing requirement and disclose its source", async ({
  page,
}) => {
  test.setTimeout(60_000);
  let calls = 0;
  let received = "";
  const requirement = "Povinné pravidlo: Částky eviduj v českých korunách.";
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action !== "chat")
      return route.fulfill({
        json: { auth: true, ai: true, paidEnabled: false },
      });
    calls++;
    expect(body.paid).toBe(false);
    if (calls === 30) received = body.messages.at(-1).content;
    return route.fulfill(stream("Fiktivní odpověď " + calls));
  });
  await page.goto("/");
  await page.getByLabel("Pracovní režim").selectOption("ASK");
  await page.getByLabel("Režim inteligence").selectOption("Thinking");
  const input = page.locator(".box textarea");
  for (let turn = 1; turn <= 30; turn++) {
    await input.fill(
      turn === 1
        ? requirement
        : "Jak pokračuje fiktivní rozpočet v kroku " + turn + "?",
    );
    await page.getByTitle("Odeslat", { exact: true }).click();
    await expect(page.locator("section.assistant").last()).toContainText(
      "Fiktivní odpověď " + turn,
    );
    await expect(page.getByTitle("Odeslat", { exact: true })).toBeVisible();
  }
  expect(received).toContain(requirement);
  expect(received).toContain('"zpráva":1');
  expect(calls).toBe(30);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await expect(page.locator("section.assistant")).toHaveCount(30);
});

test("a short follow-up uses the open app and the explicit Czech undo stays local", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action !== "chat")
      return route.fulfill({
        json: { auth: true, ai: true, paidEnabled: false },
      });
    expect(body.paid).toBe(false);
    calls++;
    const prompt = body.messages.at(-1).content;
    const refs = prompt
      .split("\n")
      .filter((line: string) => line.startsWith('{"id'));
    const css = refs
      .map((line: string) => JSON.parse(line))
      .find((entry: { path: string }) => entry.path === "style.css");
    expect(css.text).toContain("navy");
    return route.fulfill(
      stream(
        JSON.stringify({
          type: "replace",
          id: css.id,
          rev: css.rev,
          path: css.path,
          before: "navy",
          value: "teal",
        }),
      ),
    );
  });
  const click = (name: string) =>
    page
      .getByText(name, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await page.goto("/");
  await page
    .locator(".quick")
    .getByRole("button", { name: "Aplikace", exact: true })
    .click();
  const { zipSync, strToU8 } = await import("fflate");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "Fiktivní galerie.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        zipSync({
          "index.html": strToU8(
            '<link rel="stylesheet" href="style.css"><h1>Galerie</h1>',
          ),
          "style.css": strToU8("h1 {color: navy}"),
        }),
      ),
    });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  while (await page.getByTitle("Odebrat z kontextu").count())
    await page.getByTitle("Odebrat z kontextu").first().click();
  const input = page.locator(".box textarea");
  await input.fill("Udělej to hezčí.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await click("Zkontrolovat změnu");
  await click("Přijmout");
  await click("Náhled");
  const title = page
    .frameLocator('iframe[title="Živý náhled"]')
    .getByRole("heading", { name: "Galerie" });
  await expect(title).toHaveCSS("color", "rgb(0, 128, 128)");
  await input.fill("Vrať poslední změnu.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(title).toHaveCSS("color", "rgb(0, 0, 128)");
  expect(calls).toBe(1);
});

test("multipage preview keeps relative assets, form behavior and layout checks inside its sandbox", async ({
  page,
}) => {
  const { zipSync, strToU8 } = await import("fflate");
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Fiktivní zkušební stránky.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({
        "index.html": strToU8(
          '<h1>Úvod</h1><a href="info/kontakt.html#formular">Přejít na kontakt</a>',
        ),
        "info/kontakt.html": strToU8(
          '<link rel="stylesheet" href="../styles.css"><h1>Kontakt</h1><p id="dim">Málo kontrastu</p><form id="formular"><input id="name" required><button>Ověřit</button></form><output id="result"></output><a href="../index.html">Zpět na úvod</a><script src="../contact.js"></script>',
        ),
        "styles.css": strToU8(
          "body{background:#fff}h1{color:navy}#dim{color:#bbb;width:700px}",
        ),
        "contact.js": strToU8(
          'document.querySelector("form").onsubmit=e=>{e.preventDefault();document.querySelector("output").textContent="Lokální kontrola: "+document.querySelector("input").value}',
        ),
      }),
    ),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Náhled", { exact: true }).click();
  const iframe = page.locator('iframe[title="Živý náhled"]');
  const frame = iframe.contentFrame();
  await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
  await frame.getByRole("link", { name: "Přejít na kontakt" }).click();
  await expect(page.getByLabel("Stránka náhledu")).toHaveValue(
    "info/kontakt.html",
  );
  await expect(frame.getByRole("heading", { name: "Kontakt" })).toHaveCSS(
    "color",
    "rgb(0, 0, 128)",
  );
  await frame.getByRole("textbox").fill("Fiktivní jméno");
  await frame.getByRole("button", { name: "Ověřit" }).click();
  await expect(frame.locator("#result")).toHaveText(
    "Lokální kontrola: Fiktivní jméno",
  );
  await page.getByLabel("Šířka živého náhledu").selectOption("375px");
  await page.getByRole("button", { name: "Zkontrolovat rozložení" }).click();
  const report = page
    .getByRole("status")
    .filter({ hasText: "Místní kontrola DOM" });
  await expect(report).toContainText(/přetečení [1-9]\d* px/);
  await expect(report).toContainText("pole bez popisku 1");
  await expect(report).toContainText(/nízký kontrast [1-9]/);
  await expect(report).toContainText("Vizuální posouzení AI neproběhlo.");
  await frame.getByRole("link", { name: "Zpět na úvod" }).click();
  await expect(frame.getByRole("heading", { name: "Úvod" })).toBeVisible();
});

test("two actual screenshots use one consented Vision request", async ({
  page,
}) => {
  let calls = 0;
  let photo = "";
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models")
      return route.fulfill({
        json: [
          {
            id: "visual:free",
            name: "Zkušební Vision",
            free: true,
            vision: true,
            context_length: 32000,
          },
        ],
      });
    if (body.action !== "chat")
      return route.fulfill({
        json: { auth: true, ai: true, paidEnabled: false },
      });
    calls++;
    expect(body).toMatchObject({
      model: "visual:free",
      paid: false,
      mode: "ASK",
    });
    photo = body.image;
    expect(body.messages.at(-1).content).toContain(
      "První je vlevo, druhý vpravo",
    );
    return route.fulfill(stream("Simulovaná odpověď k dvojici snímků."));
  });
  await page.goto("/");
  const before = await page.screenshot({ scale: "css" });
  await page.getByTitle("Změnit motiv").click();
  const after = await page.screenshot({ scale: "css" });
  await page.getByTitle("Kontext", { exact: true }).click();
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Porovnat dva screenshoty" }).click();
  const chooser = await choosing;
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles([
    { name: "pred.png", mimeType: "image/png", buffer: before },
    { name: "po.png", mimeType: "image/png", buffer: after },
  ]);
  await expect(page.getByTitle("Odebrat obrázek")).toContainText(
    "Vlevo: pred.png · vpravo: po.png",
  );
  await page.locator(".box textarea").fill("Porovnej kontrast snímků.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(
    page.getByText("Simulovaná odpověď k dvojici snímků.", { exact: true }),
  ).toBeVisible();
  expect(calls).toBe(1);
  expect(photo).toMatch(/^data:image\/jpeg;base64,\/9j\//);
  expect(photo.length).toBeLessThanOrEqual(390000);
  await expect(page.getByTitle("Odebrat obrázek")).toHaveCount(0);
});

test("a paused project resumes with an explicitly chosen provider without regenerating the saved batch", async ({
  page,
}) => {
  const calls: string[] = [];
  const text = {
    start:
      '@@APP {"id":"new","rev":0}\n@@FILE styles.css\nbody{color:navy}\n@@END\n@@FILE app.js\ndocument.querySelector("button").onclick=e=>{e.target.textContent="Hotovo"};\n@@END\n@@DONE',
    finish:
      '@@APP {"id":"new","rev":0}\n@@FILE index.html\n<link rel="stylesheet" href="styles.css"><button>Vyzkoušet</button><script src="app.js"></script>\n@@END\n@@DONE',
  };
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models")
      return route.fulfill({
        json: [
          {
            id: body.provider === "OpenRouter" ? "first:free" : "local-test",
            name:
              body.provider === "OpenRouter" ? "První model" : "Lokální test",
            free: true,
            context_length: 32000,
            max: 4096,
            params: ["max_tokens"],
            pricing: { prompt: "0", completion: "0" },
          },
        ],
      });
    if (body.action !== "chat")
      return route.fulfill({
        json: {
          auth: true,
          ai: true,
          paidEnabled: false,
          providers: [
            { name: "OpenRouter", env: "OPENROUTER", enabled: true },
            { name: "LMStudio", env: "LMSTUDIO", enabled: true },
          ],
        },
      });
    expect(body.paid).toBe(false);
    calls.push(body.provider + " " + body.stage);
    if (body.stage === "architecture")
      return route.fulfill(
        stream(
          JSON.stringify({
            name: "Odolný test",
            summary: "Fiktivní aplikační náhled s kliknutím.",
            files: [
              { path: "styles.css", purpose: "Vzhled", needs: [] },
              { path: "app.js", purpose: "Interakce", needs: [] },
              {
                path: "index.html",
                purpose: "Úvod",
                needs: ["styles.css", "app.js"],
              },
            ],
          }),
        ),
      );
    if (calls.length === 2) return route.fulfill(stream(text.start));
    if (calls.length === 3)
      return route.fulfill({
        status: 503,
        json: { error: "Simulovaný výpadek poskytovatele" },
      });
    expect(body.model).toBe("local-test");
    expect(body.messages[0].content).not.toContain(
      'document.querySelector("button").onclick',
    );
    expect(body.messages[0].content).toContain("Relevantní hotové závislosti");
    return route.fulfill(stream(text.finish));
  });
  const click = (name: string) =>
    page
      .getByText(name, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await page.goto("/");
  await page.getByLabel("Režim inteligence").selectOption("Deep Work");
  await page
    .locator(".box textarea")
    .fill(
      "Vytvoř komplexní aplikaci fiktivního projektu s ověřovacím tlačítkem.",
    );
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(
    page.getByText(/Simulovaný výpadek poskytovatele/).first(),
  ).toBeVisible();
  expect(calls).toHaveLength(3);
  await expect(page.locator("footer")).toContainText("Uloženo lokálně");
  await page.reload();
  await click("Nástroje Pro");
  await click("Poskytovatelé AI");
  await page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "LMStudio", exact: true }),
    })
    .getByRole("button", { name: "Vybrat model" })
    .click();
  await page.getByRole("button", { name: /Lokální test/ }).click();
  await page.getByRole("button", { name: /Agent Studio/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Uložené soubory · 2/3");
  await click("Pokračovat v úkolu");
  await click("Zkontrolovat změnu");
  await click("Přijmout");
  await click("Náhled");
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await frame.getByRole("button", { name: "Vyzkoušet" }).click();
  await expect(frame.getByRole("button", { name: "Hotovo" })).toBeVisible();
  expect(calls).toEqual([
    "OpenRouter architecture",
    "OpenRouter files",
    "OpenRouter files",
    "LMStudio files",
  ]);
});
