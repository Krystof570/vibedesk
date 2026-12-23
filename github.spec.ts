import { test, expect } from "./workspace-test";
for (const generate of [false, true])
  test(
    "GitHub chat command " +
      (generate ? "with generated app" : "for open document"),
    async ({ page: p }) => {
      let writes = 0,
        ai = 0,
        connected = generate;
      const sha = "a".repeat(40);
      await p.route("**/api", (route) => {
        const b = route.request().postDataJSON();
        switch (b.action) {
          case "status":
            return route.fulfill({
              json: { auth: true, git: connected, ai: generate },
            });
          case "connectGithub":
            connected = true;
            return route.fulfill({ json: { ok: true } });
          case "chat": {
            ai++;
            const content = JSON.stringify({
              type: "file",
              id: "new",
              path: "index.html",
              rev: 0,
              value: "<h1>Test</h1>",
            });
            return route.fulfill({
              contentType: "text/event-stream",
              body:
                "data: " +
                JSON.stringify({
                  choices: [{ delta: { content }, finish_reason: "stop" }],
                }) +
                "\n\ndata: [DONE]\n\n",
            });
          }
          case "destination":
            expect(b.repo).toBe("demo/web");
            return route.fulfill({
              json: { sha, branch: "main", private: true },
            });
          case "tree":
            return route.fulfill({ json: { tree: [] } });
          case "publish":
            writes++;
            expect(b.approved).toBe(true);
            expect(b.sha).toBe(sha);
            expect(b.pr).toBe(false);
            expect(Object.values(b.changes)).toEqual([
              generate ? "<h1>Test</h1>" : "Moje poznámky",
            ]);
            return route.fulfill({
              json: { url: "https://github.com/demo/web/tree/vibedesk/demo" },
            });
          default:
            return route.abort();
        }
      });
      await p.goto("/");
      const click = (s: string) =>
        p.getByText(s, { exact: true }).first().click();
      if (!generate) {
        await click("Dokument");
        await p.locator(".paper").fill("Moje poznámky");
      }
      await p
        .locator(".box textarea")
        .fill(
          generate
            ? "Vytvoř aplikaci a ulož ji na GitHub demo/web"
            : "Ulož tento dokument na GitHub demo/web",
        );
      await p.getByTitle("Odeslat", { exact: true }).click();
      if (generate) {
        await click("Zkontrolovat změnu");
        await click("Přijmout");
      } else {
        await p
          .getByPlaceholder("github_pat_…")
          .fill("github_pat_" + "x".repeat(30));
        await p
          .getByRole("button", { name: "Připojit GitHub", exact: true })
          .click();
      }
      await expect(p.locator(".gitSave details")).toContainText(
        generate ? "index.html" : "Moje poznámky",
      );
      expect(ai).toBe(generate ? 1 : 0);
      const include = p.getByRole("checkbox", { name: /Zahrnout/ });
      await include.uncheck();
      await expect(
        p.getByText("Schválit a uložit na GitHub", { exact: true }),
      ).toBeDisabled();
      await include.check();
      const approval = p.getByRole("dialog", {
        name: "Schválit zápis na GitHub",
      });
      await click("Schválit a uložit na GitHub");
      await approval.getByRole("button", { name: "Zrušit" }).click();
      expect(writes).toBe(0);
      await click("Schválit a uložit na GitHub");
      await approval.getByRole("button", { name: "Odeslat na GitHub" }).click();
      await expect(
        p.getByText("Otevřít novou větev", { exact: true }),
      ).toHaveAttribute(
        "href",
        "https://github.com/demo/web/tree/vibedesk/demo",
      );
      expect(writes).toBe(1);
    },
  );

test("private GitHub files can be imported, edited, reviewed and sent as a PR only after approval", async ({
  page,
}) => {
  const sha = "b".repeat(40);
  const original = "<h1>Původní</h1>";
  const updated = "<h1>Upravený</h1>";
  let connected = false;
  let writes = 0;
  let ai = 0;
  let prConfirmed = false;
  const click = (name: string) =>
    page.getByText(name, { exact: true }).first().click();
  await page.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    switch (b.action) {
      case "status":
        return route.fulfill({
          json: { auth: true, git: connected, ai: true },
        });
      case "connectGithub":
        connected = true;
        return route.fulfill({ json: { ok: true } });
      case "repos":
        return route.fulfill({ json: ["demo/soukromy"] });
      case "branches":
        return route.fulfill({
          json: [
            { name: "main", commit: { sha: "a".repeat(40) } },
            { name: "prace", commit: { sha } },
          ],
        });
      case "tree":
        expect(b.branch).toBe(sha);
        return route.fulfill({
          json: {
            tree: [
              {
                path: "index.html",
                type: "blob",
                mode: "100644",
                sha: "c".repeat(40),
                size: 20,
              },
              {
                path: "styles.css",
                type: "blob",
                mode: "100644",
                sha: "d".repeat(40),
                size: 20,
              },
            ],
          },
        });
      case "blob":
        return route.fulfill({
          json: {
            text: b.sha === "c".repeat(40) ? original : "h1{color:navy}",
          },
        });
      case "chat": {
        ai++;
        expect(b.paid).toBe(false);
        const context = b.messages
          .at(-1)
          .content.split("\n")
          .find(
            (line: string) =>
              line.startsWith('{"id":') && line.includes('"path":"index.html"'),
          );
        expect(context).toBeTruthy();
        const { id, rev } = JSON.parse(context!);
        const content = JSON.stringify({
          type: "replace",
          id,
          rev,
          path: "index.html",
          before: original,
          value: updated,
        });
        return route.fulfill({
          contentType: "text/event-stream",
          body:
            "data: " +
            JSON.stringify({
              choices: [{ delta: { content }, finish_reason: "stop" }],
            }) +
            "\n\ndata: [DONE]\n\n",
        });
      }
      case "destination":
        expect(b.branch).toBe("prace");
        return route.fulfill({ json: { branch: "prace", sha, private: true } });
      case "publish":
        expect(prConfirmed).toBe(true);
        expect(b).toMatchObject({
          repo: "demo/soukromy",
          branch: "prace",
          sha,
          approved: true,
          expectedPrivate: true,
          pr: true,
          changes: { "index.html": updated },
        });
        expect(Object.keys(b.changes)).toEqual(["index.html"]);
        writes++;
        return route.fulfill({
          json: { url: "https://github.com/demo/soukromy/pull/1" },
        });
      default:
        return route.abort();
    }
  });
  await page.goto("/");
  await click("Nástroje Pro");
  await click("GitHub");
  await page
    .getByPlaceholder("github_pat_…")
    .fill("github_pat_" + "x".repeat(30));
  await page
    .getByRole("button", { name: "Připojit GitHub", exact: true })
    .click();
  async function branch() {
    await click("Načíst repozitáře");
    await expect(page.locator("datalist#repos")).toContainText("demo/soukromy");
    await page.getByPlaceholder("vlastník/repozitář").fill("demo/soukromy");
    await click("Načíst větve");
    await page.locator("fieldset select").first().selectOption("prace");
  }
  await branch();
  await click("index.html");
  await click("styles.css");
  await expect(page.getByText("✓ styles.css", { exact: true })).toBeVisible();
  await click("Importovat výběr");
  await click("Kód");
  await click("Do kontextu");
  await click("Zpět do chatu");
  await page.locator(".box textarea").fill("Uprav nadpis v index.html.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await click("Zkontrolovat změnu");
  await click("Přijmout");
  await click("Nástroje Pro");
  await click("GitHub");
  await branch();
  await page
    .locator("fieldset select")
    .nth(1)
    .selectOption({ label: "demo/soukromy • prace" });
  await click("Porovnat");
  await expect(page.locator("fieldset span.del")).toHaveText(original);
  await expect(page.locator("fieldset span.add")).toHaveText(updated);
  expect(writes).toBe(0);
  const message = page.getByRole("dialog", { name: "Zpráva commitu" });
  const approve = page.getByRole("dialog", {
    name: "Schválit zápis na GitHub",
  });
  const prepare = async () => {
    await click("Schválit a odeslat");
    await message.getByRole("textbox").fill("Upravit nadpis");
    await message.getByRole("button", { name: "Pokračovat" }).click();
  };
  await prepare();
  await approve.getByRole("button", { name: "Zrušit" }).click();
  expect(writes).toBe(0);
  await prepare();
  prConfirmed = true;
  await approve.getByRole("button", { name: "Odeslat na GitHub" }).click();
  await expect(page.getByText("Otevřít výsledek na GitHubu")).toHaveAttribute(
    "href",
    "https://github.com/demo/soukromy/pull/1",
  );
  expect(writes).toBe(1);
  expect(ai).toBe(1);
});
