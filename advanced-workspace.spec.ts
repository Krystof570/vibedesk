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
