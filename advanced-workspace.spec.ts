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
